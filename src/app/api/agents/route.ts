import { NextRequest, NextResponse } from "next/server";
import { queryAll, runReturning } from "@/lib/db";

export async function GET() {
  const agents = await queryAll("SELECT * FROM agents ORDER BY name");
  return NextResponse.json(agents);
}

export async function POST(req: NextRequest) {
  const { name, phone, email, label, birthday, hire_date, bio } = await req.json();
  if (!name) return NextResponse.json({ error: "Name is required." }, { status: 400 });
  const row = await runReturning<{ id: number }>(
    `INSERT INTO agents (name, phone, email, label, birthday, hire_date, bio)
     VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
    [name, phone ?? null, email ?? null, label ?? "call or text", birthday ?? null, hire_date ?? null, bio ?? null]
  );
  return NextResponse.json({ id: row?.id });
}
