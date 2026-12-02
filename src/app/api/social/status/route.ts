import { NextResponse } from "next/server";

interface AyrshareDisplayName {
  platform: string;
  displayName?: string;
  username?: string;
  pageName?: string;
}

/**
 * Reports whether Ayrshare is wired up (AYRSHARE_API_KEY set in Vercel) and,
 * if so, which social accounts are actually linked over on Ayrshare's own
 * dashboard -- account linking itself happens there, not in this app.
 */
export async function GET() {
  const apiKey = process.env.AYRSHARE_API_KEY;
  if (!apiKey) {
    return NextResponse.json({ connected: false, accounts: [] });
  }

  try {
    const res = await fetch("https://api.ayrshare.com/api/user", {
      headers: { Authorization: `Bearer ${apiKey}` },
    });
    if (!res.ok) {
      return NextResponse.json({ connected: false, error: `Ayrshare returned ${res.status}`, accounts: [] });
    }
    const data = await res.json();
    const active: string[] = data.activeSocialAccounts ?? [];
    const names: AyrshareDisplayName[] = data.displayNames ?? [];

    const accounts = active.map((platform) => {
      const match = names.find((n) => n.platform === platform);
      return {
        platform,
        label: match?.pageName || match?.displayName || match?.username || null,
      };
    });

    return NextResponse.json({ connected: true, accounts });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Couldn't reach Ayrshare.";
    return NextResponse.json({ connected: false, error: message, accounts: [] });
  }
}
