import { NextResponse } from "next/server";
import crypto from "crypto";
import { buildAuthorizeUrl, generatePkcePair } from "@/lib/canva";

export async function GET() {
  const { verifier, challenge } = generatePkcePair();
  const state = crypto.randomBytes(16).toString("hex");
  const url = buildAuthorizeUrl(state, challenge);

  const res = NextResponse.redirect(url);
  // Short-lived, httpOnly cookies just to carry the PKCE verifier/state
  // through the OAuth round trip. Not used for anything else.
  res.cookies.set("canva_pkce_verifier", verifier, {
    httpOnly: true,
    sameSite: "lax",
    maxAge: 600,
    path: "/",
  });
  res.cookies.set("canva_oauth_state", state, {
    httpOnly: true,
    sameSite: "lax",
    maxAge: 600,
    path: "/",
  });
  return res;
}
