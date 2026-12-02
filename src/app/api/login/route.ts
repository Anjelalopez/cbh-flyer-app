import { NextRequest, NextResponse } from "next/server";
import { verifyPassword, setSessionCookie } from "@/lib/auth";

export async function POST(req: NextRequest) {
  const { email, password } = await req.json();
  if (!email || !password) {
    return NextResponse.json({ error: "Email and password are required." }, { status: 400 });
  }
  if (!(await verifyPassword(email, password))) {
    return NextResponse.json({ error: "Incorrect email or password." }, { status: 401 });
  }
  await setSessionCookie();
  return NextResponse.json({ ok: true });
}
