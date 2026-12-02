"use client";
import { useEffect, useState } from "react";

interface Flyer {
  id: number;
  flyer_type: string;
  title: string;
  subject_type: string | null;
  subject_id: number | null;
  source: string;
  status: string;
  image_path: string | null;
  pdf_path: string | null;
  created_at: string;
  agent_name: string | null;
  listing_address: string | null;
  scheduled_for: string | null;
  auto_post_platforms: string[] | null;
  posted_at: string | null;
  post_result: string | null;
}

const TYPE_LABELS: Record<string, string> = {
  listing: "Listing",
  agent_spotlight: "Agent spotlight",
  company_promo: "Company promo",
  team_promo: "Team promo",
  birthday: "Birthday",
  anniversary: "Anniversary",
  welcome: "Welcome",
  holiday: "Holiday",
  sale_congrats: "Sale congrats",
  custom: "Custom",
};

function formatDate(iso: string): string {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

export default function FlyersPage() {
  const [flyers, setFlyers] = useState<Flyer[]>([]);
  const [loading, setLoading] = useState(true);
  const [showUpload, setShowUpload] = useState(false);
  const [schedulingId, setSchedulingId] = useState<number | null>(null);

  async function load() {
    setLoading(true);
    const res = await fetch("/api/flyers");
    setFlyers(await res.json());
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, []);

  async function approve(id: number) {
    await fetch(`/api/flyers/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "approve" }),
    });
    load();
  }

  async function remove(id: number) {
    if (!confirm("Delete this flyer? This can't be undone.")) return;
    await fetch(`/api/flyers/${id}`, { method: "DELETE" });
    load();
  }

  async function unschedule(id: number) {
    await fetch(`/api/flyers/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "unschedule" }),
    });
    load();
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-[#012169]">Flyers</h1>
        <button
          onClick={() => setShowUpload((v) => !v)}
          className="bg-[#012169] text-white rounded-md px-4 py-2 text-sm font-semibold hover:bg-[#001a52]"
        >
          {showUpload ? "Close" : "+ Upload a flyer"}
        </button>
      </div>

      {showUpload && (
        <UploadForm
          onDone={() => {
            setShowUpload(false);
            load();
          }}
        />
      )}

      {loading ? (
        <p className="text-sm text-gray-500">Loading...</p>
      ) : flyers.length === 0 ? (
        <p className="text-sm text-gray-500">
          No flyers yet. Listing flyers you generate will show up here, or upload one you already made.
        </p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {flyers.map((f) => (
            <div key={f.id} className="bg-white rounded-xl shadow overflow-hidden flex flex-col">
              <div className="bg-gray-100 aspect-[4/5] flex items-center justify-center overflow-hidden">
                {f.image_path ? (
                  <img src={f.image_path} alt={f.title} className="w-full h-full object-cover" />
                ) : f.pdf_path ? (
                  <span className="text-xs text-gray-400">PDF only</span>
                ) : (
                  <span className="text-xs text-gray-400">No preview</span>
                )}
              </div>
              <div className="p-4 flex-1 flex flex-col">
                <p className="text-xs font-semibold text-[#012169] uppercase tracking-wide">
                  {TYPE_LABELS[f.flyer_type] ?? f.flyer_type}
                </p>
                <p className="font-semibold text-gray-800 mt-1">{f.title}</p>
                {(f.agent_name || f.listing_address) && (
                  <p className="text-xs text-gray-500 mt-0.5">{f.agent_name ?? f.listing_address}</p>
                )}
                <p
                  className={`text-xs mt-1 font-medium ${
                    f.status === "pending_review" ? "text-yellow-700" : "text-green-700"
                  }`}
                >
                  {f.status === "pending_review" ? "Pending your review" : "Approved"}
                </p>

                {f.posted_at ? (
                  <p className="text-xs mt-1 font-medium text-green-700">
                    Posted {formatDate(f.posted_at)} to {f.auto_post_platforms?.join(", ")}
                  </p>
                ) : f.scheduled_for ? (
                  <div className="text-xs mt-1 bg-blue-50 border border-blue-100 rounded px-2 py-1.5">
                    <p className="font-medium text-blue-800">
                      Scheduled to post {formatDate(f.scheduled_for)} — {f.auto_post_platforms?.join(" & ")}
                    </p>
                    {f.post_result && <p className="text-red-600 mt-0.5">Last attempt: {f.post_result}</p>}
                    <button onClick={() => unschedule(f.id)} className="text-blue-700 hover:underline mt-0.5">
                      Cancel schedule
                    </button>
                  </div>
                ) : null}

                {schedulingId === f.id && (
                  <ScheduleForm
                    flyer={f}
                    onDone={() => {
                      setSchedulingId(null);
                      load();
                    }}
                    onCancel={() => setSchedulingId(null)}
                  />
                )}

                <div className="mt-auto pt-3 flex flex-wrap gap-2 text-xs">
                  {f.status === "pending_review" && (
                    <button
                      onClick={() => approve(f.id)}
                      className="bg-[#012169] text-white rounded px-3 py-1.5 font-semibold hover:bg-[#001a52]"
                    >
                      Approve
                    </button>
                  )}
                  {f.image_path && !f.scheduled_for && !f.posted_at && (
                    <button
                      onClick={() => setSchedulingId(schedulingId === f.id ? null : f.id)}
                      className="border border-[#012169] text-[#012169] rounded px-3 py-1.5 font-semibold hover:bg-gray-50"
                    >
                      Schedule to post
                    </button>
                  )}
                  {f.image_path && (
                    <a
                      href={f.image_path}
                      download
                      className="border border-[#012169] text-[#012169] rounded px-3 py-1.5 font-semibold hover:bg-gray-50"
                    >
                      Download to share
                    </a>
                  )}
                  {f.pdf_path && (
                    <a
                      href={f.pdf_path}
                      download
                      className="border border-[#012169] text-[#012169] rounded px-3 py-1.5 font-semibold hover:bg-gray-50"
                    >
                      Print (PDF)
                    </a>
                  )}
                  <button onClick={() => remove(f.id)} className="text-red-600 hover:underline ml-auto">
                    Delete
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function ScheduleForm({
  flyer,
  onDone,
  onCancel,
}: {
  flyer: Flyer;
  onDone: () => void;
  onCancel: () => void;
}) {
  const [date, setDate] = useState("");
  const [facebook, setFacebook] = useState(true);
  const [instagram, setInstagram] = useState(true);
  const [gmb, setGmb] = useState(true);
  const [tiktok, setTiktok] = useState(true);
  const [linkedin, setLinkedin] = useState(true);
  const [snapchat, setSnapchat] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const todayStr = new Date().toISOString().slice(0, 10);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!date) return setError("Pick a date.");
    const platforms = [
      facebook && "facebook",
      instagram && "instagram",
      gmb && "gmb",
      tiktok && "tiktok",
      linkedin && "linkedin",
      snapchat && "snapchat",
    ].filter(Boolean);
    if (platforms.length === 0) return setError("Pick at least one platform.");

    setSaving(true);
    const res = await fetch(`/api/flyers/${flyer.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "schedule", scheduled_for: date, platforms }),
    });
    setSaving(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error ?? "Couldn't schedule this flyer.");
      return;
    }
    onDone();
  }

  return (
    <form onSubmit={submit} className="mt-2 bg-gray-50 border border-gray-200 rounded-lg p-3 space-y-2 text-xs">
      <p className="font-semibold text-gray-700">
        Approve this flyer to post automatically on a future date — you won&apos;t need to do anything else that day.
      </p>
      <div>
        <label className="block font-semibold text-gray-600 mb-1">Post on</label>
        <input
          type="date"
          className="input"
          min={todayStr}
          value={date}
          onChange={(e) => setDate(e.target.value)}
        />
      </div>
      <div className="flex gap-4">
        <label className="flex items-center gap-1.5">
          <input type="checkbox" checked={facebook} onChange={(e) => setFacebook(e.target.checked)} />
          Facebook
        </label>
        <label className="flex items-center gap-1.5">
          <input type="checkbox" checked={instagram} onChange={(e) => setInstagram(e.target.checked)} />
          Instagram
        </label>
        <label className="flex items-center gap-1.5">
          <input type="checkbox" checked={gmb} onChange={(e) => setGmb(e.target.checked)} />
          Google Business
        </label>
        <label className="flex items-center gap-1.5">
          <input type="checkbox" checked={tiktok} onChange={(e) => setTiktok(e.target.checked)} />
          TikTok
        </label>
        <label className="flex items-center gap-1.5">
          <input type="checkbox" checked={linkedin} onChange={(e) => setLinkedin(e.target.checked)} />
          LinkedIn
        </label>
        <label className="flex items-center gap-1.5">
          <input type="checkbox" checked={snapchat} onChange={(e) => setSnapchat(e.target.checked)} />
          Snapchat
        </label>
      </div>
      {error && <p className="text-red-600">{error}</p>}
      <div className="flex gap-2 pt-1">
        <button
          type="submit"
          disabled={saving}
          className="bg-[#012169] text-white rounded px-3 py-1.5 font-semibold hover:bg-[#001a52] disabled:opacity-50"
        >
          {saving ? "Saving..." : "Confirm schedule"}
        </button>
        <button type="button" onClick={onCancel} className="text-gray-600 hover:underline">
          Cancel
        </button>
      </div>
    </form>
  );
}

function UploadForm({ onDone }: { onDone: () => void }) {
  const [title, setTitle] = useState("");
  const [flyerType, setFlyerType] = useState("custom");
  const [image, setImage] = useState<File | null>(null);
  const [pdf, setPdf] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!title.trim()) return setError("Give the flyer a title.");
    if (!image && !pdf) return setError("Upload an image and/or a PDF.");

    setSaving(true);
    const form = new FormData();
    form.set("title", title);
    form.set("flyer_type", flyerType);
    if (image) form.set("image", image);
    if (pdf) form.set("pdf", pdf);

    const res = await fetch("/api/flyers", { method: "POST", body: form });
    setSaving(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error ?? "Upload failed.");
      return;
    }
    onDone();
  }

  return (
    <form onSubmit={submit} className="bg-white rounded-xl shadow p-5 mb-6 space-y-4">
      <div>
        <label className="block text-xs font-semibold text-gray-600 mb-1">Title</label>
        <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Maria Lopez - Agent Spotlight" />
      </div>
      <div>
        <label className="block text-xs font-semibold text-gray-600 mb-1">Flyer type</label>
        <select className="input" value={flyerType} onChange={(e) => setFlyerType(e.target.value)}>
          {Object.entries(TYPE_LABELS).map(([val, label]) => (
            <option key={val} value={val}>
              {label}
            </option>
          ))}
        </select>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1">
            Image (to download/share) — PNG or JPG
          </label>
          <input type="file" accept="image/png,image/jpeg" onChange={(e) => setImage(e.target.files?.[0] ?? null)} />
        </div>
        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1">PDF (to print)</label>
          <input type="file" accept="application/pdf" onChange={(e) => setPdf(e.target.files?.[0] ?? null)} />
        </div>
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <button
        type="submit"
        disabled={saving}
        className="bg-[#012169] text-white rounded-md px-4 py-2 text-sm font-semibold hover:bg-[#001a52] disabled:opacity-50"
      >
        {saving ? "Uploading..." : "Add to library"}
      </button>
    </form>
  );
}
