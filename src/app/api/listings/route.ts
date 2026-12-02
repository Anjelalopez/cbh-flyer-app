import { NextRequest, NextResponse } from "next/server";
import db from "@/lib/db";

export async function GET() {
  const listings = db
    .prepare(
      `SELECT listings.*, agents.name as agent_name
       FROM listings LEFT JOIN agents ON agents.id = listings.agent_id
       ORDER BY listings.updated_at DESC`
    )
    .all();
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

  const info = db
    .prepare(
      `INSERT INTO listings
        (agent_id, address, new_price, old_price, beds, baths, cars, feature_highlight, status_banner, bilingual_tagline, open_house_time, language)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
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
      language ?? "bilingual"
    );

  return NextResponse.json({ id: info.lastInsertRowid });
}
