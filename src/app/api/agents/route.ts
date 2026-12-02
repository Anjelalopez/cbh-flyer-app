import { NextRequest, NextResponse } from "next/server";
import db from "@/lib/db";

export async function GET() {
  const agents = db.prepare("SELECT * FROM agents ORDER BY name").all();
  return NextResponse.json(agents);
}

export async function POST(req: NextRequest) {
  const { name, phone, email, label } = await req.json();
  if (!name) return NextResponse.json({ error: "Name is required." }, { status: 400 });
  const info = db
    .prepare("INSERT INTO agents (name, phone, email, label) VALUES (?, ?, ?, ?)")
    .run(name, phone ?? null, email ?? null, label ?? "call or text");
  return NextResponse.json({ id: info.lastInsertRowid });
}
