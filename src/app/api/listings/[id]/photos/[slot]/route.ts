import { NextRequest, NextResponse } from "next/server";
import { queryOne, run } from "@/lib/db";
import { getFile, putFile } from "@/lib/storage";
import { PHOTO_SLOTS, PhotoFieldKey } from "@/lib/template";
import { cropAndResize } from "@/lib/crop";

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

  const row = await queryOne<PhotoRow>(
    "SELECT original_path FROM listing_photos WHERE listing_id = $1 AND slot = $2",
    [id, slotKey]
  );
  if (!row) return NextResponse.json({ error: "Photo not found for this listing/slot." }, { status: 404 });

  const buffer = await getFile(row.original_path);

  const slotDef = PHOTO_SLOTS[slotKey];
  const outW = Math.round(slotDef.boxWidth * 2);
  const outH = Math.round(slotDef.boxHeight * 2);

  const croppedBuffer = await cropAndResize(buffer, { x, y, width, height }, outW, outH);
  const croppedRef = await putFile(`listings/${id}/${slotKey}-cropped.jpg`, croppedBuffer, "image/jpeg");

  await run(
    `UPDATE listing_photos SET crop_x=$1, crop_y=$2, crop_width=$3, crop_height=$4, auto_cropped=0, canva_asset_id=NULL
     WHERE listing_id=$5 AND slot=$6`,
    [x, y, width, height, id, slotKey]
  );

  const cacheBusted = croppedRef.includes("?") ? `${croppedRef}&t=${Date.now()}` : `${croppedRef}?t=${Date.now()}`;
  return NextResponse.json({
    slot: slotKey,
    croppedUrl: cacheBusted,
  });
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string; slot: string }> }) {
  const { id, slot } = await params;
  await run("DELETE FROM listing_photos WHERE listing_id = $1 AND slot = $2", [id, slot]);
  return NextResponse.json({ ok: true });
}
