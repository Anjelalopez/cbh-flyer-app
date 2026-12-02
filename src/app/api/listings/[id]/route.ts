import { NextRequest, NextResponse } from "next/server";
import db from "@/lib/db";

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const listing = db
    .prepare(
      `SELECT listings.*, agents.name as agent_name, agents.phone as agent_phone_num,
              agents.label as agent_label_field, agents.headshot_path as agent_headshot_path,
              agents.headshot_asset_id as agent_headshot_asset_id
       FROM listings LEFT JOIN agents ON agents.id = listings.agent_id
       WHERE listings.id = ?`
    )
    .get(id);
  if (!listing) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const photos = db.prepare("SELECT * FROM listing_photos WHERE listing_id = ?").all(id);

  return NextResponse.json({ ...listing, photos });
}

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await req.json();
  const {
    agent_id,
    address,
    new_price,
    old_price,
    beds,
    baths,
    cars,
    feature_highlight,
    status_banner,
    bilingual_tagline,
    open_house_time,
    language,
  } = body;

  db.prepare(
    `UPDATE listings SET
      agent_id=?, address=?, new_price=?, old_price=?, beds=?, baths=?, cars=?,
      feature_highlight=?, status_banner=?, bilingual_tagline=?, open_house_time=?, language=?,
      updated_at=datetime('now')
     WHERE id=?`
  ).run(
    agent_id ?? null,
    address,
    new_price ?? null,
    old_price ?? null,
    beds ?? null,
    baths ?? null,
    cars ?? null,
    feature_highlight ?? null,
    status_banner ?? "For Sale",
    bilingual_tagline ?? null,
    open_house_time ?? null,
    language ?? "bilingual",
    id
  );

  return NextResponse.json({ ok: true });
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  db.prepare("DELETE FROM listings WHERE id = ?").run(id);
  return NextResponse.json({ ok: true });
}
