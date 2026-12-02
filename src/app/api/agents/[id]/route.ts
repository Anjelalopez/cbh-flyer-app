import { NextRequest, NextResponse } from "next/server";
import db from "@/lib/db";

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const agent = db.prepare("SELECT * FROM agents WHERE id = ?").get(id);
  if (!agent) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(agent);
}

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { name, phone, email, label } = await req.json();
  db.prepare(
    "UPDATE agents SET name=?, phone=?, email=?, label=?, updated_at=datetime('now') WHERE id=?"
  ).run(name, phone ?? null, email ?? null, label ?? "call or text", id);
  return NextResponse.json({ ok: true });
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  db.prepare("DELETE FROM agents WHERE id = ?").run(id);
  return NextResponse.json({ ok: true });
}
