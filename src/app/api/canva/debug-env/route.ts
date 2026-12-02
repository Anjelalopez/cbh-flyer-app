import { NextResponse } from "next/server";

// TEMPORARY diagnostic route -- not a secret leak (just confirms which
// redirect URI the running deployment actually has loaded). Delete this
// file once the Canva redirect mismatch is resolved.
export async function GET() {
  return NextResponse.json({
    CANVA_REDIRECT_URI: process.env.CANVA_REDIRECT_URI ?? null,
    CANVA_CLIENT_ID: process.env.CANVA_CLIENT_ID ?? null,
    hasClientSecret: !!process.env.CANVA_CLIENT_SECRET,
    VERCEL_GIT_COMMIT_SHA: process.env.VERCEL_GIT_COMMIT_SHA ?? null,
  });
}
