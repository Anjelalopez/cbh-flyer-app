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
  // 30 minutes -- 10 was too tight for a real person to read the Canva
  // consent screen and click Allow, especially the first time.
  const OAUTH_COOKIE_MAX_AGE = 1800;
  res.cookies.set("canva_pkce_verifier", verifier, {
    httpOnly: true,
    sameSite: "lax",
    maxAge: OAUTH_COOKIE_MAX_AGE,
    path: "/",
  });
  res.cookies.set("canva_oauth_state", state, {
    httpOnly: true,
    sameSite: "lax",
    maxAge: OAUTH_COOKIE_MAX_AGE,
    path: "/",
  });
  return res;
}
