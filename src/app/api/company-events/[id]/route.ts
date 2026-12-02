import { NextRequest, NextResponse } from "next/server";
import { run } from "@/lib/db";

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { name, month, day, active, canva_template_url } = await req.json();

  if (typeof active === "boolean" && name === undefined) {
    await run("UPDATE company_events SET active = $1 WHERE id = $2", [active, id]);
    return NextResponse.json({ ok: true });
  }

  if (typeof canva_template_url === "string" && name === undefined) {
    await run(
      "UPDATE company_events SET canva_template_url = $1, canva_template_updated_at = NOW() WHERE id = $2",
      [canva_template_url || null, id]
    );
    return NextResponse.json({ ok: true });
  }

  if (!name || !month || !day) {
    return NextResponse.json({ error: "Name, month, and day are required." }, { status: 400 });
  }
  await run(
    "UPDATE company_events SET name=$1, month=$2, day=$3, canva_template_url=$4, canva_template_updated_at=NOW() WHERE id=$5",
    [name, month, day, canva_template_url || null, id]
  );
  return NextResponse.json({ ok: true });
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await run("DELETE FROM company_events WHERE id = $1", [id]);
  return NextResponse.json({ ok: true });
}
