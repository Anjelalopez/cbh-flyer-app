import Link from "next/link";
import db from "@/lib/db";

interface Listing {
  id: number;
  address: string;
  new_price: string | null;
  status_banner: string | null;
  agent_name: string | null;
  last_generated_at: string | null;
}

export default function ListingsPage() {
  const listings = db
    .prepare(
      `SELECT listings.*, agents.name as agent_name FROM listings
       LEFT JOIN agents ON agents.id = listings.agent_id
       ORDER BY listings.updated_at DESC`
    )
    .all() as Listing[];

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-[#012169]">Listings</h1>
        <Link
          href="/listings/new"
          className="bg-[#012169] text-white rounded-md px-4 py-2 text-sm font-semibold hover:bg-[#001a52]"
        >
          + New listing
        </Link>
      </div>

      {listings.length === 0 ? (
        <p className="text-sm text-gray-500">No listings yet. Add your first one.</p>
      ) : (
        <div className="bg-white rounded-xl shadow divide-y">
          {listings.map((l) => (
            <Link key={l.id} href={`/listings/${l.id}`} className="flex items-center justify-between px-5 py-4 hover:bg-gray-50">
              <div>
                <p className="font-semibold text-gray-800">{l.address}</p>
                <p className="text-xs text-gray-500">
                  {l.status_banner ?? "For Sale"} · {l.new_price ?? "no price set"} · {l.agent_name ?? "no agent"}
                </p>
              </div>
              <span className="text-xs text-gray-400">{l.last_generated_at ? "Flyer generated" : "Not generated yet"}</span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
