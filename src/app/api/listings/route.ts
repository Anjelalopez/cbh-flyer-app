import { NextRequest, NextResponse } from "next/server";
import { queryAll, runReturning } from "@/lib/db";

export async function GET() {
  const listings = await queryAll(
    `SELECT listings.*, agents.name as agent_name
     FROM listings LEFT JOIN agents ON agents.id = listings.agent_id
     ORDER BY listings.updated_at DESC`
  );
  return NextResponse.json(listings);
}

export async function POST(req: NextRequest) {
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

  if (!address) return NextResponse.json({ error: "Address is required." }, { status: 400 });

  const row = await runReturning<{ id: number }>(
    `INSERT INTO listings
      (agent_id, address, new_price, old_price, beds, baths, cars, feature_highlight, status_banner, bilingual_tagline, open_house_time, language)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
     RETURNING id`,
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
    ]
  );

  return NextResponse.json({ id: row?.id });
}
