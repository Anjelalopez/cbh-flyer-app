import { NextRequest, NextResponse } from "next/server";
import { queryAll, runReturning } from "@/lib/db";

export async function GET() {
  const events = await queryAll(
    "SELECT * FROM company_events ORDER BY month, day"
  );
  return NextResponse.json(events);
}

export async function POST(req: NextRequest) {
  const { name, month, day, canva_template_url } = await req.json();
  if (!name || !month || !day) {
    return NextResponse.json({ error: "Name, month, and day are required." }, { status: 400 });
  }
  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return NextResponse.json({ error: "Invalid month or day." }, { status: 400 });
  }
  const row = await runReturning<{ id: number }>(
    `INSERT INTO company_events (name, month, day, canva_template_url, canva_template_updated_at)
     VALUES ($1, $2, $3, $4, $5) RETURNING id`,
    [name, month, day, canva_template_url || null, canva_template_url ? new Date() : null]
  );
  return NextResponse.json({ id: row?.id });
}
