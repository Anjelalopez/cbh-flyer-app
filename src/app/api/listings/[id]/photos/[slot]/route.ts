import { NextRequest, NextResponse } from "next/server";
import db from "@/lib/db";
import fs from "fs/promises";
import path from "path";
import { PHOTO_SLOTS, PhotoFieldKey } from "@/lib/template";
import { cropAndResize } from "@/lib/crop";

const PUBLIC_UPLOADS = path.join(process.cwd(), "public", "uploads", "listings");

interface PhotoRow {
  original_path: string;
}

/** Manual crop override: the agent/admin dragged/resized the crop box themselves. */
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string; slot: string }> }) {
  const { id, slot } = await params;
  const slotKey = slot as PhotoFieldKey;
  if (!PHOTO_SLOTS[slotKey]) {
    return NextResponse.json({ error: "Unknown photo slot." }, { status: 400 });
  }

  const { x, y, width, height } = await req.json();
  if ([x, y, width, height].some((v) => typeof v !== "number" || Number.isNaN(v))) {
    return NextResponse.json({ error: "x, y, width, height (numbers) are required." }, { status: 400 });
  }

  const row = db
    .prepare("SELECT original_path FROM listing_photos WHERE listing_id = ? AND slot = ?")
    .get(id, slotKey) as PhotoRow | undefined;
  if (!row) return NextResponse.json({ error: "Photo not found for this listing/slot." }, { status: 404 });

  const originalAbsPath = path.join(process.cwd(), "public", row.original_path.replace(/^\//, ""));
  const buffer = await fs.readFile(originalAbsPath);

  const slotDef = PHOTO_SLOTS[slotKey];
  const outW = Math.round(slotDef.boxWidth * 2);
  const outH = Math.round(slotDef.boxHeight * 2);

  const croppedBuffer = await cropAndResize(buffer, { x, y, width, height }, outW, outH);
  const croppedRelPath = `/uploads/listings/${id}/${slotKey}-cropped.jpg`;
  await fs.mkdir(path.join(PUBLIC_UPLOADS, id), { recursive: true });
  await fs.writeFile(path.join(PUBLIC_UPLOADS, id, `${slotKey}-cropped.jpg`), croppedBuffer);

  db.prepare(
    `UPDATE listing_photos SET crop_x=?, crop_y=?, crop_width=?, crop_height=?, auto_cropped=0, canva_asset_id=NULL
     WHERE listing_id=? AND slot=?`
  ).run(x, y, width, height, id, slotKey);

  return NextResponse.json({
    slot: slotKey,
    croppedUrl: croppedRelPath + `?t=${Date.now()}`,
  });
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string; slot: string }> }) {
  const { id, slot } = await params;
  db.prepare("DELETE FROM listing_photos WHERE listing_id = ? AND slot = ?").run(id, slot);
  return NextResponse.json({ ok: true });
}
