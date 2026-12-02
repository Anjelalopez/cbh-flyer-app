import { NextResponse } from "next/server";
import { isConnected, getStoredTokens } from "@/lib/canva";

export async function GET() {
  const connected = await isConnected();
  const tokens = connected ? await getStoredTokens() : undefined;
  return NextResponse.json({
    connected,
    updatedAt: tokens?.updated_at ?? null,
  });
}
