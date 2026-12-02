"use client";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import PhotoSlotEditor from "@/components/PhotoSlotEditor";

interface ListingDetail {
  id: number;
  address: string;
  status_banner: string | null;
  new_price: string | null;
  agent_name: string | null;
  canva_export_url: string | null;
  photos: { slot: string; cropped_path: string }[];
}

const SLOTS: { key: string; label: string; aspect: number }[] = [
  { key: "main_photo", label: "Main / hero photo", aspect: 1119.6776045420759 / 602.0166830048092 },
  { key: "small_photo_1", label: "Small photo 1", aspect: 342.88570901225125 / 298.74262989258796 },
  { key: "small_photo_2", label: "Small photo 2", aspect: 352.1226386691846 / 299.54376842808324 },
  { key: "small_photo_3", label: "Small photo 3", aspect: 347.66908762849425 / 298.59192574564804 },
];

export default function ListingDetailPage() {
  const params = useParams();
  const id = Number(params.id);
  const [listing, setListing] = useState<ListingDetail | null>(null);
  const [generating, setGenerating] = useState(false);
  const [genError, setGenError] = useState("");

  function load() {
    fetch(`/api/listings/${id}`)
      .then((r) => r.json())
      .then(setListing);
  }

  useEffect(load, [id]);

  async function generate() {
    setGenerating(true);
    setGenError("");
    const res = await fetch(`/api/listings/${id}/generate`, { method: "POST" });
    setGenerating(false);
    if (res.ok) {
      load();
    } else {
      const data = await res.json();
      setGenError(data.error || "Couldn't generate the flyer.");
    }
  }

  if (!listing) return <p className="text-sm text-gray-500">Loading...</p>;

  const photoFor = (slot: string) => listing.photos.find((p) => p.slot === slot)?.cropped_path;

  return (
    <div>
      <h1 className="text-2xl font-bold text-[#012169] mb-1">{listing.address}</h1>
      <p className="text-sm text-gray-500 mb-6">
        {listing.status_banner ?? "For Sale"} · {listing.new_price ?? "no price set"} · {listing.agent_name ?? "no agent assigned"}
      </p>

      <div className="grid md:grid-cols-2 gap-8">
        <div>
          <h2 className="text-sm font-semibold text-gray-700 mb-3">Photos</h2>
          <div className="grid grid-cols-2 gap-3">
            {SLOTS.map((s) => (
              <PhotoSlotEditor
                key={s.key}
                listingId={id}
                slot={s.key}
                label={s.label}
                targetAspect={s.aspect}
                initialCroppedUrl={photoFor(s.key)}
              />
            ))}
          </div>
          <p className="text-xs text-gray-400 mt-3">
            Photos are auto-cropped to fit their spot on the flyer. If a crop doesn't look right, click "Adjust crop" to fix it yourself.
          </p>
        </div>

        <div>
          <h2 className="text-sm font-semibold text-gray-700 mb-3">Flyer</h2>
          <div className="bg-white rounded-xl shadow p-4">
            {listing.canva_export_url ? (
              <img src={listing.canva_export_url} alt="Flyer preview" className="w-full rounded-md mb-4" />
            ) : (
              <div className="w-full aspect-[4/5] bg-gray-100 rounded-md flex items-center justify-center text-sm text-gray-400 mb-4">
                No flyer generated yet
              </div>
            )}
            <button
              onClick={generate}
              disabled={generating}
              className="w-full bg-[#012169] text-white rounded-md px-4 py-2 text-sm font-semibold disabled:opacity-60"
            >
              {generating ? "Generating..." : listing.canva_export_url ? "Regenerate flyer" : "Generate flyer"}
            </button>
            {genError && <p className="text-xs text-red-600 mt-2">{genError}</p>}
            {listing.canva_export_url && (
              <a
                href={listing.canva_export_url}
                download
                className="block text-center text-xs text-[#012169] underline mt-3"
              >
                Download flyer image
              </a>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
