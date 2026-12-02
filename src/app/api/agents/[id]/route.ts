import { NextRequest, NextResponse } from "next/server";
import { queryOne, run } from "@/lib/db";

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const agent = await queryOne("SELECT * FROM agents WHERE id = $1", [id]);
  if (!agent) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(agent);
}

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { name, phone, email, label, birthday, hire_date, bio } = await req.json();
  await run(
    `UPDATE agents SET name=$1, phone=$2, email=$3, label=$4, birthday=$5, hire_date=$6, bio=$7, updated_at=NOW()
     WHERE id=$8`,
    [name, phone ?? null, email ?? null, label ?? "call or text", birthday ?? null, hire_date ?? null, bio ?? null, id]
  );
  return NextResponse.json({ ok: true });
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await run("DELETE FROM agents WHERE id = $1", [id]);
  return NextResponse.json({ ok: true });
}
