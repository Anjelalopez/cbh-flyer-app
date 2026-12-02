import { NextRequest, NextResponse } from "next/server";
import { queryAll, queryOne, run } from "@/lib/db";

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const listing = await queryOne(
    `SELECT listings.*, agents.name as agent_name, agents.phone as agent_phone_num,
            agents.label as agent_label_field, agents.headshot_path as agent_headshot_path,
            agents.headshot_asset_id as agent_headshot_asset_id
     FROM listings LEFT JOIN agents ON agents.id = listings.agent_id
     WHERE listings.id = $1`,
    [id]
  );
  if (!listing) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const photos = await queryAll("SELECT * FROM listing_photos WHERE listing_id = $1", [id]);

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

  await run(
    `UPDATE listings SET
      agent_id=$1, address=$2, new_price=$3, old_price=$4, beds=$5, baths=$6, cars=$7,
      feature_highlight=$8, status_banner=$9, bilingual_tagline=$10, open_house_time=$11, language=$12,
      updated_at=NOW()
     WHERE id=$13`,
    [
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
      id,
    ]
  );

  return NextResponse.json({ ok: true });
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await run("DELETE FROM listings WHERE id = $1", [id]);
  return NextResponse.json({ ok: true });
}
