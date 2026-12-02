import { NextRequest, NextResponse } from "next/server";
import { run } from "@/lib/db";

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { name, month, day, active } = await req.json();

  if (typeof active === "boolean" && name === undefined) {
    await run("UPDATE company_events SET active = $1 WHERE id = $2", [active, id]);
    return NextResponse.json({ ok: true });
  }

  if (!name || !month || !day) {
    return NextResponse.json({ error: "Name, month, and day are required." }, { status: 400 });
  }
  await run(
    "UPDATE company_events SET name=$1, month=$2, day=$3 WHERE id=$4",
    [name, month, day, id]
  );
  return NextResponse.json({ ok: true });
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await run("DELETE FROM company_events WHERE id = $1", [id]);
  return NextResponse.json({ ok: true });
}
