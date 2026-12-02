import { NextRequest, NextResponse } from "next/server";
import { exchangeCodeForTokens } from "@/lib/canva";

export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const error = url.searchParams.get("error");

  const expectedState = req.cookies.get("canva_oauth_state")?.value;
  const verifier = req.cookies.get("canva_pkce_verifier")?.value;

  if (error) {
    return NextResponse.redirect(new URL(`/settings/canva?error=${encodeURIComponent(error)}`, req.url));
  }
  if (!code || !state || !verifier || state !== expectedState) {
    // TEMPORARY diagnostics: show exactly which piece is missing, without
    // exposing the actual secret values. Remove once the OAuth flow works.
    const why = new URLSearchParams({
      hasCode: String(!!code),
      hasState: String(!!state),
      hasVerifierCookie: String(!!verifier),
      hasExpectedStateCookie: String(!!expectedState),
      stateMatches: String(state === expectedState),
      allCookieNames: req.cookies.getAll().map((c) => c.name).join(","),
    });
    return NextResponse.redirect(new URL(`/settings/canva?error=state_mismatch&${why.toString()}`, req.url));
  }

  try {
    await exchangeCodeForTokens(code, verifier);
  } catch (e: unknown) {
    console.error("Canva OAuth callback failed:", e);
    const message = e instanceof Error ? e.message : "Unknown error";
    // Keep the redirect URL short no matter what the error contains.
    const safeMessage = message.slice(0, 150);
    return NextResponse.redirect(new URL(`/settings/canva?error=${encodeURIComponent(safeMessage)}`, req.url));
  }

  const res = NextResponse.redirect(new URL("/settings/canva?connected=1", req.url));
  res.cookies.delete("canva_oauth_state");
  res.cookies.delete("canva_pkce_verifier");
  return res;
}
