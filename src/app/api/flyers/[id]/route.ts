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
