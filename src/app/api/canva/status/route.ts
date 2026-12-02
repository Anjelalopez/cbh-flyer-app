import { NextResponse } from "next/server";
import { isConnected, getStoredTokens } from "@/lib/canva";

export async function GET() {
  const connected = isConnected();
  const tokens = connected ? getStoredTokens() : undefined;
  return NextResponse.json({
    connected,
    updatedAt: tokens?.updated_at ?? null,
  });
}
