import { NextRequest, NextResponse } from "next/server";
import { queryAll, run } from "@/lib/db";

/**
 * Finds every flyer whose scheduled_for date has arrived (today or earlier,
 * in case a run was ever missed) and hasn't been posted yet, and publishes
 * it to the platforms chosen when it was scheduled -- via Ayrshare, once
 * that's connected. Works for ANY flyer in the library (listing, birthday,
 * holiday, company promo, etc.) -- scheduling isn't holiday-specific.
 *
 * Meant to be hit once a day by a Vercel Schedule once the app is deployed.
 * Safe to call more than once a day or more than once on the same flyer --
 * already-posted flyers (posted_at set) are skipped.
 */

interface DueFlyer {
  id: number;
  title: string;
  image_path: string | null;
  auto_post_platforms: string[] | null;
}

export async function GET(req: NextRequest) {
  // This route is exempt from the normal session-cookie check (see
  // middleware.ts) because Vercel's Schedule calls it directly, with no
  // browser login. Verify it's actually Vercel's scheduler instead:
  // Vercel sends `Authorization: Bearer $CRON_SECRET` when CRON_SECRET is
  // set in the project's env vars. Until that's set, this only runs for
  // local testing (no secret configured = no check -- fine for dev).
  const cronSecret = process.env.CRON_SECRET;
  if (cronSecret) {
    const authHeader = req.headers.get("authorization");
    if (authHeader !== `Bearer ${cronSecret}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  const due = await queryAll<DueFlyer>(
    `SELECT id, title, image_path, auto_post_platforms
     FROM flyers
     WHERE scheduled_for IS NOT NULL
       AND scheduled_for <= CURRENT_DATE
       AND posted_at IS NULL`
  );

  const apiKey = process.env.AYRSHARE_API_KEY;
  const results: Array<{ id: number; title: string; ok: boolean; message: string }> = [];

  for (const flyer of due) {
    if (!flyer.image_path) {
      await run("UPDATE flyers SET post_result = $1 WHERE id = $2", [
        "Can't post -- no shareable image on this flyer.",
        flyer.id,
      ]);
      results.push({ id: flyer.id, title: flyer.title, ok: false, message: "No image" });
      continue;
    }

    if (!apiKey) {
      // Ayrshare isn't connected yet. Leave scheduled_for alone so this
      // flyer is simply picked up again on the next run once it is --
      // nothing is lost, nothing needs to be rescheduled by hand.
      await run("UPDATE flyers SET post_result = $1 WHERE id = $2", [
        "Waiting on Ayrshare connection -- will post automatically once it's set up.",
        flyer.id,
      ]);
      results.push({ id: flyer.id, title: flyer.title, ok: false, message: "Ayrshare not connected" });
      continue;
    }

    try {
      const platforms = flyer.auto_post_platforms ?? [];
      const res = await fetch("https://api.ayrshare.com/api/post", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          post: flyer.title,
          platforms,
          mediaUrls: [flyer.image_path],
        }),
      });
      const data = await res.json();

      if (res.ok && !data.errors) {
        await run("UPDATE flyers SET posted_at = NOW(), post_result = $1 WHERE id = $2", [
          "Posted successfully.",
          flyer.id,
        ]);
        results.push({ id: flyer.id, title: flyer.title, ok: true, message: "Posted" });
      } else {
        const message = typeof data?.message === "string" ? data.message : "Ayrshare rejected the post.";
        await run("UPDATE flyers SET post_result = $1 WHERE id = $2", [message, flyer.id]);
        results.push({ id: flyer.id, title: flyer.title, ok: false, message });
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "Unknown error posting to Ayrshare.";
      await run("UPDATE flyers SET post_result = $1 WHERE id = $2", [message, flyer.id]);
      results.push({ id: flyer.id, title: flyer.title, ok: false, message });
    }
  }

  return NextResponse.json({ checked: due.length, results });
}
