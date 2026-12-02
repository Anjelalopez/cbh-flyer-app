import { NextRequest, NextResponse } from "next/server";
import db from "@/lib/db";
import fs from "fs/promises";
import path from "path";
import { PHOTO_SLOTS, PhotoFieldKey, aspectRatioFor } from "@/lib/template";
import { computeCenteredCrop, cropAndResize, getImageDimensions } from "@/lib/crop";

const PUBLIC_UPLOADS = path.join(process.cwd(), "public", "uploads", "listings");

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const form = await req.formData();
  const file = form.get("file") as File | null;
  const slot = form.get("slot") as PhotoFieldKey | null;

  if (!file || !slot || !PHOTO_SLOTS[slot]) {
    return NextResponse.json({ error: "A file and a valid slot name are required." }, { status: 400 });
  }

  const dir = path.join(PUBLIC_UPLOADS, id);
  await fs.mkdir(dir, { recursive: true });

  const buffer = Buffer.from(await file.arrayBuffer());
  const { width, height } = await getImageDimensions(buffer);

  const targetAspect = aspectRatioFor(slot);
  const autoBox = computeCenteredCrop(width, height, targetAspect);

  // Output at 2x the flyer box size for sharpness.
  const slotDef = PHOTO_SLOTS[slot];
  const outW = Math.round(slotDef.boxWidth * 2);
  const outH = Math.round(slotDef.boxHeight * 2);

  const originalRelPath = `/uploads/listings/${id}/${slot}-original.jpg`;
  const croppedRelPath = `/uploads/listings/${id}/${slot}-cropped.jpg`;

  await fs.writeFile(path.join(PUBLIC_UPLOADS, id, `${slot}-original.jpg`), buffer);
  const croppedBuffer = await cropAndResize(buffer, autoBox, outW, outH);
  await fs.writeFile(path.join(PUBLIC_UPLOADS, id, `${slot}-cropped.jpg`), croppedBuffer);

  db.prepare(
    `INSERT INTO listing_photos (listing_id, slot, original_path, cropped_path, crop_x, crop_y, crop_width, crop_height, auto_cropped)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)
     ON CONFLICT(listing_id, slot) DO UPDATE SET
       original_path=excluded.original_path,
       cropped_path=excluded.cropped_path,
       crop_x=excluded.crop_x, crop_y=excluded.crop_y,
       crop_width=excluded.crop_width, crop_height=excluded.crop_height,
       auto_cropped=1,
       canva_asset_id=NULL`
  ).run(id, slot, originalRelPath, croppedRelPath, autoBox.x, autoBox.y, autoBox.width, autoBox.height);

  return NextResponse.json({
    slot,
    originalUrl: originalRelPath,
    croppedUrl: croppedRelPath + `?t=${Date.now()}`,
    imageWidth: width,
    imageHeight: height,
    cropBox: autoBox,
    autoCropped: true,
  });
}
