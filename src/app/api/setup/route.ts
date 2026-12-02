import { NextRequest, NextResponse } from "next/server";
import { createAdmin, hasAdmin, setSessionCookie } from "@/lib/auth";

export async function POST(req: NextRequest) {
  if (await hasAdmin()) {
    return NextResponse.json({ error: "Admin account already exists." }, { status: 400 });
  }
  const { email, password } = await req.json();
  if (!email || !password || password.length < 8) {
    return NextResponse.json(
      { error: "Email and a password of at least 8 characters are required." },
      { status: 400 }
    );
  }
  await createAdmin(email, password);
  await setSessionCookie();
  return NextResponse.json({ ok: true });
}
