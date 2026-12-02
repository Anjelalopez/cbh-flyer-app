import { NextRequest, NextResponse } from "next/server";
import db from "@/lib/db";
import fs from "fs/promises";
import path from "path";
import { aspectRatioFor } from "@/lib/template";
import { computeCenteredCrop, cropAndResize, getImageDimensions } from "@/lib/crop";

const PUBLIC_UPLOADS = path.join(process.cwd(), "public", "uploads", "agents");

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const form = await req.formData();
  const file = form.get("file") as File | null;
  if (!file) return NextResponse.json({ error: "A file is required." }, { status: 400 });

  const dir = path.join(PUBLIC_UPLOADS, id);
  await fs.mkdir(dir, { recursive: true });

  const buffer = Buffer.from(await file.arrayBuffer());
  const { width, height } = await getImageDimensions(buffer);
  const box = computeCenteredCrop(width, height, aspectRatioFor("agent_headshot"));

  const croppedBuffer = await cropAndResize(buffer, box, 500, 500);
  const croppedRelPath = `/uploads/agents/${id}/headshot-cropped.jpg`;
  await fs.writeFile(path.join(dir, "headshot-cropped.jpg"), croppedBuffer);

  db.prepare("UPDATE agents SET headshot_path=?, headshot_asset_id=NULL, updated_at=datetime('now') WHERE id=?").run(
    croppedRelPath,
    id
  );

  return NextResponse.json({ croppedUrl: croppedRelPath + `?t=${Date.now()}` });
}
