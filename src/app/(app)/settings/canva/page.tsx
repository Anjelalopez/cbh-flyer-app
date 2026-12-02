"use client";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";

function CanvaSettingsInner() {
  const params = useSearchParams();
  const [status, setStatus] = useState<{ connected: boolean; updatedAt: string | null } | null>(null);

  useEffect(() => {
    fetch("/api/canva/status")
      .then((r) => r.json())
      .then(setStatus);
  }, []);

  const error = params.get("error");
  const justConnected = params.get("connected");

  return (
    <div className="max-w-xl">
      <h1 className="text-2xl font-bold text-[#012169] mb-2">Canva connection</h1>
      <p className="text-sm text-gray-600 mb-6">
        This connects the flyer tool to your Canva account so it can pull your brand template and generate flyers.
      </p>

      {justConnected && (
        <div className="bg-green-50 border border-green-200 text-green-800 text-sm rounded-md px-4 py-3 mb-4">
          Canva connected successfully.
        </div>
      )}
      {error && (
        <div className="bg-red-50 border border-red-200 text-red-800 text-sm rounded-md px-4 py-3 mb-4">
          Connection failed: {error}
        </div>
      )}

      <div className="bg-white rounded-xl shadow p-6">
        {status === null ? (
          <p className="text-sm text-gray-500">Checking status...</p>
        ) : status.connected ? (
          <div>
            <p className="text-sm text-gray-700 mb-1">
              <span className="inline-block w-2 h-2 rounded-full bg-green-500 mr-2" />
              Connected
            </p>
            {status.updatedAt && (
              <p className="text-xs text-gray-400 mb-4">Last refreshed: {status.updatedAt} UTC</p>
            )}
            <a
              href="/api/canva/connect"
              className="inline-block text-sm text-[#012169] underline underline-offset-2"
            >
              Reconnect / switch Canva account
            </a>
          </div>
        ) : (
          <div>
            <p className="text-sm text-gray-700 mb-4">
              <span className="inline-block w-2 h-2 rounded-full bg-gray-400 mr-2" />
              Not connected yet
            </p>
            <a
              href="/api/canva/connect"
              className="inline-block bg-[#012169] text-white rounded-md px-4 py-2 text-sm font-semibold hover:bg-[#001a52]"
            >
              Connect Canva account
            </a>
          </div>
        )}
      </div>
    </div>
  );
}

export default function CanvaSettingsPage() {
  return (
    <Suspense fallback={<p className="text-sm text-gray-500">Loading...</p>}>
      <CanvaSettingsInner />
    </Suspense>
  );
}
