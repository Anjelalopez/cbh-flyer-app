import { NextRequest, NextResponse } from "next/server";
import { queryAll, queryOne, run } from "@/lib/db";
import QRCode from "qrcode";
import { uploadAsset, autofillDesign, exportDesign, AutofillData, isConnected } from "@/lib/canva";
import { getFile, putFile } from "@/lib/storage";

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

export async function POST(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  if (!(await isConnected())) {
    return NextResponse.json(
      { error: "Canva isn't connected yet. Go to Settings > Canva connection first." },
      { status: 400 }
    );
  }

  const listing = await queryOne<ListingRow>("SELECT * FROM listings WHERE id = $1", [id]);
  if (!listing) return NextResponse.json({ error: "Listing not found." }, { status: 404 });

  const photos = await queryAll<PhotoRow>("SELECT * FROM listing_photos WHERE listing_id = $1", [id]);
  const photoBySlot = Object.fromEntries(photos.map((p) => [p.slot, p]));

  if (!photoBySlot["main_photo"]) {
    return NextResponse.json({ error: "Upload at least a main photo before generating the flyer." }, { status: 400 });
  }

  const agent = listing.agent_id
    ? await queryOne<AgentRow>("SELECT * FROM agents WHERE id = $1", [listing.agent_id])
    : undefined;

  // Upload every photo that doesn't already have a Canva asset for its current crop.
  for (const slot of ["main_photo", "small_photo_1", "small_photo_2", "small_photo_3"] as const) {
    const photo = photoBySlot[slot];
    if (photo && !photo.canva_asset_id) {
      const buffer = await getFile(photo.cropped_path);
      const assetId = await uploadAsset(buffer, `${slot}-${id}.jpg`);
      await run("UPDATE listing_photos SET canva_asset_id=$1 WHERE listing_id=$2 AND slot=$3", [assetId, id, slot]);
      photo.canva_asset_id = assetId;
    }
  }

  let agentHeadshotAssetId = agent?.headshot_asset_id ?? null;
  if (agent && agent.headshot_path && !agentHeadshotAssetId) {
    const buffer = await getFile(agent.headshot_path);
    agentHeadshotAssetId = await uploadAsset(buffer, `headshot-${agent.id}.jpg`);
    await run("UPDATE agents SET headshot_asset_id=$1 WHERE id=$2", [agentHeadshotAssetId, agent.id]);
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

  // Download both a shareable image and a print-quality PDF so we have a
  // permanent copy (Canva's export URLs expire).
  const pngUrl = await exportDesign(design.id, "png");
  const imgBuffer = Buffer.from(await (await fetch(pngUrl)).arrayBuffer());
  const flyerRef = await putFile(`listings/${id}/flyer.png`, imgBuffer, "image/png");

  const pdfUrl = await exportDesign(design.id, "pdf");
  const pdfBuffer = Buffer.from(await (await fetch(pdfUrl)).arrayBuffer());
  const pdfRef = await putFile(`listings/${id}/flyer.pdf`, pdfBuffer, "application/pdf");

  await run(
    "UPDATE listings SET canva_design_id=$1, canva_export_url=$2, last_generated_at=NOW() WHERE id=$3",
    [design.id, flyerRef, id]
  );

  // Keep this listing's flyer up to date in the shared Flyers library too.
  const existing = await queryOne<{ id: number }>(
    "SELECT id FROM flyers WHERE flyer_type = 'listing' AND subject_type = 'listing' AND subject_id = $1",
    [id]
  );
  if (existing) {
    await run(
      `UPDATE flyers SET title=$1, source='generated', status='approved', canva_design_id=$2,
         image_path=$3, pdf_path=$4, approved_at=NOW()
       WHERE id=$5`,
      [`${listing.address} Flyer`, design.id, flyerRef, pdfRef, existing.id]
    );
  } else {
    await run(
      `INSERT INTO flyers (flyer_type, title, subject_type, subject_id, source, status, canva_design_id, image_path, pdf_path, approved_at)
       VALUES ('listing', $1, 'listing', $2, 'generated', 'approved', $3, $4, $5, NOW())`,
      [`${listing.address} Flyer`, id, design.id, flyerRef, pdfRef]
    );
  }

  const cacheBusted = flyerRef.includes("?") ? `${flyerRef}&t=${Date.now()}` : `${flyerRef}?t=${Date.now()}`;
  return NextResponse.json({
    designId: design.id,
    flyerUrl: cacheBusted,
  });
}
