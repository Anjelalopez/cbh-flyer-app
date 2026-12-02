"use client";
import { useEffect, useState } from "react";

const PLATFORM_LABELS: Record<string, string> = {
  facebook: "Facebook",
  instagram: "Instagram",
  gmb: "Google Business Profile",
  tiktok: "TikTok",
  linkedin: "LinkedIn",
  snapchat: "Snapchat",
  youtube: "YouTube",
  twitter: "X",
  pinterest: "Pinterest",
};

interface Account {
  platform: string;
  label: string | null;
}

interface Status {
  connected: boolean;
  accounts: Account[];
  error?: string;
}

export default function SocialSettingsPage() {
  const [status, setStatus] = useState<Status | null>(null);

  useEffect(() => {
    fetch("/api/social/status")
      .then((r) => r.json())
      .then(setStatus);
  }, []);

  const wanted = ["facebook", "instagram", "gmb", "tiktok", "linkedin", "snapchat"];
  const linkedPlatforms = status?.accounts.map((a) => a.platform) ?? [];

  return (
    <div className="max-w-xl">
      <h1 className="text-2xl font-bold text-[#012169] mb-2">Social posting</h1>
      <p className="text-sm text-gray-600 mb-6">
        This is what auto-posts your approved flyers to Facebook, Instagram, Google Business Profile, TikTok,
        LinkedIn, and Snapchat, through Ayrshare.
      </p>

      <div className="bg-white rounded-xl shadow p-6">
        {status === null ? (
          <p className="text-sm text-gray-500">Checking status...</p>
        ) : !status.connected ? (
          <div>
            <p className="text-sm text-gray-700 mb-3">
              <span className="inline-block w-2 h-2 rounded-full bg-gray-400 mr-2" />
              Not connected yet
            </p>
            <p className="text-xs text-gray-500 mb-4">
              {status.error
                ? `Ayrshare key is set but something's off: ${status.error}`
                : "No Ayrshare API key is saved in Vercel yet."}
            </p>
            <a
              href="https://billing.ayrshare.com/b/9B6bJ15Oidr9fz615u1Nu0h?utm_source=claude"
              target="_blank"
              className="inline-block bg-[#012169] text-white rounded-md px-4 py-2 text-sm font-semibold hover:bg-[#001a52]"
            >
              Start Ayrshare free trial
            </a>
          </div>
        ) : (
          <div>
            <p className="text-sm text-gray-700 mb-4">
              <span className="inline-block w-2 h-2 rounded-full bg-green-500 mr-2" />
              Connected to Ayrshare
            </p>
            <ul className="space-y-1.5">
              {wanted.map((p) => {
                const linked = linkedPlatforms.includes(p);
                const account = status.accounts.find((a) => a.platform === p);
                return (
                  <li key={p} className="flex items-center justify-between text-sm">
                    <span>{PLATFORM_LABELS[p] ?? p}</span>
                    {linked ? (
                      <span className="text-green-700 text-xs font-medium">
                        Linked{account?.label ? ` — ${account.label}` : ""}
                      </span>
                    ) : (
                      <span className="text-gray-400 text-xs">Not linked</span>
                    )}
                  </li>
                );
              })}
            </ul>
            <a
              href="https://app.ayrshare.com"
              target="_blank"
              className="inline-block text-sm text-[#012169] underline underline-offset-2 mt-4"
            >
              Link or manage accounts on Ayrshare
            </a>
          </div>
        )}
      </div>
    </div>
  );
}
