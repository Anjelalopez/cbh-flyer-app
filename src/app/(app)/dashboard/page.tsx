import Link from "next/link";
import db from "@/lib/db";
import { isConnected } from "@/lib/canva";

export default function DashboardPage() {
  const agentCount = (db.prepare("SELECT COUNT(*) as c FROM agents").get() as any).c;
  const listingCount = (db.prepare("SELECT COUNT(*) as c FROM listings").get() as any).c;
  const connected = isConnected();

  return (
    <div>
      <h1 className="text-2xl font-bold text-[#012169] mb-6">Dashboard</h1>

      {!connected && (
        <div className="bg-yellow-50 border border-yellow-200 text-yellow-800 text-sm rounded-md px-4 py-3 mb-6">
          Canva isn't connected yet — flyers can't be generated until you{" "}
          <Link href="/settings/canva" className="underline font-semibold">
            connect your Canva account
          </Link>
          .
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
        <StatCard label="Agents" value={agentCount} href="/agents" />
        <StatCard label="Listings" value={listingCount} href="/listings" />
        <StatCard label="Canva" value={connected ? "Connected" : "Not connected"} href="/settings/canva" />
      </div>

      <div className="flex gap-3">
        <Link
          href="/listings/new"
          className="bg-[#012169] text-white rounded-md px-4 py-2 text-sm font-semibold hover:bg-[#001a52]"
        >
          + New listing
        </Link>
        <Link
          href="/agents/new"
          className="bg-white border border-[#012169] text-[#012169] rounded-md px-4 py-2 text-sm font-semibold hover:bg-gray-50"
        >
          + New agent
        </Link>
      </div>
    </div>
  );
}

function StatCard({ label, value, href }: { label: string; value: string | number; href: string }) {
  return (
    <Link href={href} className="bg-white rounded-xl shadow p-5 hover:shadow-md transition">
      <p className="text-xs text-gray-500 uppercase tracking-wide">{label}</p>
      <p className="text-2xl font-bold text-[#012169] mt-1">{value}</p>
    </Link>
  );
}
