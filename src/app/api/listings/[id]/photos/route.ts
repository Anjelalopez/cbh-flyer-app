import { NextRequest, NextResponse } from "next/server";
import { run } from "@/lib/db";
import { putFile } from "@/lib/storage";
import { PHOTO_SLOTS, PhotoFieldKey, aspectRatioFor } from "@/lib/template";
import { computeCenteredCrop, cropAndResize, getImageDimensions } from "@/lib/crop";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const form = await req.formData();
  const file = form.get("file") as File | null;
  const slot = form.get("slot") as PhotoFieldKey | null;

  if (!file || !slot || !PHOTO_SLOTS[slot]) {
    return NextResponse.json({ error: "A file and a valid slot name are required." }, { status: 400 });
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const { width, height } = await getImageDimensions(buffer);

  const targetAspect = aspectRatioFor(slot);
  const autoBox = computeCenteredCrop(width, height, targetAspect);

  // Output at 2x the flyer box size for sharpness.
  const slotDef = PHOTO_SLOTS[slot];
  const outW = Math.round(slotDef.boxWidth * 2);
  const outH = Math.round(slotDef.boxHeight * 2);

  const originalRef = await putFile(`listings/${id}/${slot}-original.jpg`, buffer, "image/jpeg");
  const croppedBuffer = await cropAndResize(buffer, autoBox, outW, outH);
  const croppedRef = await putFile(`listings/${id}/${slot}-cropped.jpg`, croppedBuffer, "image/jpeg");

  await run(
    `INSERT INTO listing_photos (listing_id, slot, original_path, cropped_path, crop_x, crop_y, crop_width, crop_height, auto_cropped)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 1)
     ON CONFLICT (listing_id, slot) DO UPDATE SET
       original_path=excluded.original_path,
       cropped_path=excluded.cropped_path,
       crop_x=excluded.crop_x, crop_y=excluded.crop_y,
       crop_width=excluded.crop_width, crop_height=excluded.crop_height,
       auto_cropped=1,
       canva_asset_id=NULL`,
    [id, slot, originalRef, croppedRef, autoBox.x, autoBox.y, autoBox.width, autoBox.height]
  );

  const cacheBusted = croppedRef.includes("?") ? `${croppedRef}&t=${Date.now()}` : `${croppedRef}?t=${Date.now()}`;
  return NextResponse.json({
    slot,
    originalUrl: originalRef,
    croppedUrl: cacheBusted,
    imageWidth: width,
    imageHeight: height,
    cropBox: autoBox,
    autoCropped: true,
  });
}
