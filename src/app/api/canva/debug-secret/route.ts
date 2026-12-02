import { NextResponse } from "next/server";

// TEMPORARY diagnostic endpoint. Reports shape info about the Canva client
// secret without ever exposing its actual value, so we can confirm whether
// the value saved in Vercel matches what Canva expects (starts with
// "cnvca", reasonable length, no stray whitespace/newline from a
// copy-paste mishap). Delete this route once the Canva connection works.
export async function GET() {
  const raw = process.env.CANVA_CLIENT_SECRET ?? "";
  const trimmed = raw.trim();
  return NextResponse.json({
    rawLen: raw.length,
    trimmedLen: trimmed.length,
    startsWithCnvca: trimmed.startsWith("cnvca"),
    firstThree: trimmed.slice(0, 3),
    lastThree: trimmed.slice(-3),
    hasLeadingWhitespace: raw.length !== raw.trimStart().length,
    hasTrailingWhitespace: raw.length !== raw.trimEnd().length,
    hasNewline: raw.includes("\n") || raw.includes("\r"),
  });
}
