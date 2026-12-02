import { NextRequest, NextResponse } from "next/server";
import { run } from "@/lib/db";
import { putFile } from "@/lib/storage";
import { aspectRatioFor } from "@/lib/template";
import { computeCenteredCrop, cropAndResize, getImageDimensions } from "@/lib/crop";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const form = await req.formData();
  const file = form.get("file") as File | null;
  if (!file) return NextResponse.json({ error: "A file is required." }, { status: 400 });

  const buffer = Buffer.from(await file.arrayBuffer());
  const { width, height } = await getImageDimensions(buffer);
  const box = computeCenteredCrop(width, height, aspectRatioFor("agent_headshot"));

  const croppedBuffer = await cropAndResize(buffer, box, 500, 500);
  const croppedRef = await putFile(`agents/${id}/headshot-cropped.jpg`, croppedBuffer, "image/jpeg");

  await run(
    "UPDATE agents SET headshot_path=$1, headshot_asset_id=NULL, updated_at=NOW() WHERE id=$2",
    [croppedRef, id]
  );

  const cacheBusted = croppedRef.includes("?") ? `${croppedRef}&t=${Date.now()}` : `${croppedRef}?t=${Date.now()}`;
  return NextResponse.json({ croppedUrl: cacheBusted });
}
