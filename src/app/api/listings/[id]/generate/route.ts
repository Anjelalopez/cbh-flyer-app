import { NextRequest, NextResponse } from "next/server";
import db from "@/lib/db";
import fs from "fs/promises";
import path from "path";
import QRCode from "qrcode";
import { uploadAsset, autofillDesign, exportDesignAsImage, AutofillData, isConnected } from "@/lib/canva";

interface ListingRow {
  id: number;
  agent_id: number | null;
  address: string;
  new_price: string | null;
  old_price: string | null;
  beds: number | null;
  baths: number | null;
  cars: number | null;
  feature_highlight: string | null;
  status_banner: string | null;
  bilingual_tagline: string | null;
  open_house_time: string | null;
}
interface AgentRow {
  id: number;
  name: string;
  phone: string | null;
  label: string | null;
  headshot_path: string | null;
  headshot_asset_id: string | null;
}
interface PhotoRow {
  slot: string;
  cropped_path: string;
  canva_asset_id: string | null;
}

async function readPublicFile(relPath: string): Promise<Buffer> {
  const abs = path.join(process.cwd(), "public", relPath.replace(/^\//, ""));
  return fs.readFile(abs);
}

export async function POST(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  if (!isConnected()) {
    return NextResponse.json(
      { error: "Canva isn't connected yet. Go to Settings > Canva connection first." },
      { status: 400 }
    );
  }

  const listing = db.prepare("SELECT * FROM listings WHERE id = ?").get(id) as ListingRow | undefined;
  if (!listing) return NextResponse.json({ error: "Listing not found." }, { status: 404 });

  const photos = db.prepare("SELECT * FROM listing_photos WHERE listing_id = ?").all(id) as PhotoRow[];
  const photoBySlot = Object.fromEntries(photos.map((p) => [p.slot, p]));

  if (!photoBySlot["main_photo"]) {
    return NextResponse.json({ error: "Upload at least a main photo before generating the flyer." }, { status: 400 });
  }

  const agent = listing.agent_id
    ? (db.prepare("SELECT * FROM agents WHERE id = ?").get(listing.agent_id) as AgentRow | undefined)
    : undefined;

  // Upload every photo that doesn't already have a Canva asset for its current crop.
  for (const slot of ["main_photo", "small_photo_1", "small_photo_2", "small_photo_3"] as const) {
    const photo = photoBySlot[slot];
    if (photo && !photo.canva_asset_id) {
      const buffer = await readPublicFile(photo.cropped_path);
      const assetId = await uploadAsset(buffer, `${slot}-${id}.jpg`);
      db.prepare("UPDATE listing_photos SET canva_asset_id=? WHERE listing_id=? AND slot=?").run(assetId, id, slot);
      photo.canva_asset_id = assetId;
    }
  }

  let agentHeadshotAssetId = agent?.headshot_asset_id ?? null;
  if (agent && agent.headshot_path && !agentHeadshotAssetId) {
    const buffer = await readPublicFile(agent.headshot_path);
    agentHeadshotAssetId = await uploadAsset(buffer, `headshot-${agent.id}.jpg`);
    db.prepare("UPDATE agents SET headshot_asset_id=? WHERE id=?").run(agentHeadshotAssetId, agent.id);
  }

  // QR code: until the brokerage website's per-listing property pages exist,
  // this encodes a direct call/text link to the agent so it's useful today.
  // Swap this for the property-page URL once that's built.
  const qrTarget = agent?.phone ? `tel:${agent.phone.replace(/[^\d+]/g, "")}` : "https://cbhancocks.example";
  const qrPngBuffer = await QRCode.toBuffer(qrTarget, { type: "png", margin: 1, width: 400 });
  const qrAssetId = await uploadAsset(qrPngBuffer, `qr-${id}.png`);

  const bedsBathsCars = `🛏️${listing.beds ?? "-"}|🛁${listing.baths ?? "-"}|🚙${listing.cars ?? "-"}|`;

  const data: AutofillData = {
    address: { type: "text", text: listing.address },
    new_price: { type: "text", text: listing.new_price ?? "" },
    old_price: { type: "text", text: listing.old_price ?? "" },
    beds_baths_cars: { type: "text", text: bedsBathsCars },
    feature_highlight: { type: "text", text: listing.feature_highlight ?? "" },
    status_banner: { type: "text", text: listing.status_banner ?? "For Sale" },
    bilingual_tagline: { type: "text", text: listing.bilingual_tagline ?? "" },
    open_house_time: { type: "text", text: listing.open_house_time ?? "" },
    agent_name: { type: "text", text: agent?.name ?? "" },
    agent_phone: { type: "text", text: agent?.phone ?? "" },
    agent_label: { type: "text", text: agent?.label ?? "call or text" },
    qr_code: { type: "image", asset_id: qrAssetId },
  };

  for (const slot of ["main_photo", "small_photo_1", "small_photo_2", "small_photo_3"] as const) {
    const photo = photoBySlot[slot];
    if (photo?.canva_asset_id) {
      data[slot] = { type: "image", asset_id: photo.canva_asset_id };
    }
  }
  if (agentHeadshotAssetId) {
    data["agent_headshot"] = { type: "image", asset_id: agentHeadshotAssetId };
  }

  const design = await autofillDesign(`${listing.address} Flyer`, data);
  const exportUrl = await exportDesignAsImage(design.id);

  // Download the export so we have a permanent copy (Canva's export URLs expire).
  const imgRes = await fetch(exportUrl);
  const imgBuffer = Buffer.from(await imgRes.arrayBuffer());
  const flyerDir = path.join(process.cwd(), "public", "uploads", "listings", id);
  await fs.mkdir(flyerDir, { recursive: true });
  await fs.writeFile(path.join(flyerDir, "flyer.png"), imgBuffer);
  const flyerRelPath = `/uploads/listings/${id}/flyer.png`;

  db.prepare(
    "UPDATE listings SET canva_design_id=?, canva_export_url=?, last_generated_at=datetime('now') WHERE id=?"
  ).run(design.id, flyerRelPath, id);

  return NextResponse.json({
    designId: design.id,
    flyerUrl: flyerRelPath + `?t=${Date.now()}`,
  });
}
