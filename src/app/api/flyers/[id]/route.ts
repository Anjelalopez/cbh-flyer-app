import { NextRequest, NextResponse } from "next/server";
import { queryOne, run } from "@/lib/db";
import { deleteFile } from "@/lib/storage";

interface FlyerRow {
  id: number;
  image_path: string | null;
  pdf_path: string | null;
}

/** Approve a pending flyer, or update its title. */
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await req.json();

  if (body.action === "approve") {
    await run("UPDATE flyers SET status = 'approved', approved_at = NOW() WHERE id = $1", [id]);
    return NextResponse.json({ ok: true });
  }

  // Schedule this flyer to auto-post on a future date. Approving her choice
  // of date/platforms IS the approval step she asked for -- scheduling a
  // flyer always marks it approved, so nothing further is needed from her
  // before the posting day arrives.
  if (body.action === "schedule") {
    const scheduledFor = typeof body.scheduled_for === "string" ? body.scheduled_for.trim() : "";
    const ALLOWED_PLATFORMS = ["facebook", "instagram", "gmb", "tiktok", "linkedin", "snapchat"];
    const platforms = Array.isArray(body.platforms)
      ? body.platforms.filter((p: unknown) => ALLOWED_PLATFORMS.includes(p as string))
      : [];

    if (!scheduledFor || !/^\d{4}-\d{2}-\d{2}$/.test(scheduledFor)) {
      return NextResponse.json({ error: "A valid date (YYYY-MM-DD) is required." }, { status: 400 });
    }
    if (platforms.length === 0) {
      return NextResponse.json(
        {
          error:
            "Pick at least one platform (Facebook, Instagram, Google Business Profile, TikTok, LinkedIn, or Snapchat).",
        },
        { status: 400 }
      );
    }

    const flyer = await queryOne<FlyerRow>("SELECT id, image_path, pdf_path FROM flyers WHERE id = $1", [id]);
    if (!flyer) return NextResponse.json({ error: "Not found" }, { status: 404 });
    if (!flyer.image_path) {
      return NextResponse.json(
        { error: "This flyer needs a shareable image before it can be scheduled to post." },
        { status: 400 }
      );
    }

    await run(
      `UPDATE flyers
       SET scheduled_for = $1, auto_post_platforms = $2, status = 'approved',
           approved_at = COALESCE(approved_at, NOW()), posted_at = NULL, post_result = NULL
       WHERE id = $3`,
      [scheduledFor, platforms, id]
    );
    return NextResponse.json({ ok: true });
  }

  // Cancel a scheduled auto-post (the flyer itself is untouched/stays approved).
  if (body.action === "unschedule") {
    await run(
      "UPDATE flyers SET scheduled_for = NULL, auto_post_platforms = NULL, posted_at = NULL, post_result = NULL WHERE id = $1",
      [id]
    );
    return NextResponse.json({ ok: true });
  }

  if (typeof body.title === "string" && body.title.trim()) {
    await run("UPDATE flyers SET title = $1 WHERE id = $2", [body.title.trim(), id]);
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Nothing to update." }, { status: 400 });
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const row = await queryOne<FlyerRow>("SELECT id, image_path, pdf_path FROM flyers WHERE id = $1", [id]);
  if (!row) return NextResponse.json({ error: "Not found" }, { status: 404 });

  if (row.image_path) await deleteFile(row.image_path);
  if (row.pdf_path) await deleteFile(row.pdf_path);
  await run("DELETE FROM flyers WHERE id = $1", [id]);

  return NextResponse.json({ ok: true });
}
