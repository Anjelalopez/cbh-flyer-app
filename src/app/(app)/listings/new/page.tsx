"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

interface Agent {
  id: number;
  name: string;
}

const STATUS_OPTIONS = [
  "For Sale",
  "Open House",
  "Price Reduced",
  "Just Listed",
  "Under Contract",
  "Pending",
  "Coming Soon",
  "Back on Market",
  "Sold",
  "For Rent/Lease",
];

export default function NewListingPage() {
  const router = useRouter();
  const [agents, setAgents] = useState<Agent[]>([]);
  const [form, setForm] = useState({
    agent_id: "",
    address: "",
    new_price: "",
    old_price: "",
    beds: "",
    baths: "",
    cars: "",
    feature_highlight: "",
    status_banner: "For Sale",
    bilingual_tagline: "",
    open_house_time: "",
    language: "bilingual",
  });
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/agents")
      .then((r) => r.json())
      .then(setAgents);
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const res = await fetch("/api/listings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        agent_id: form.agent_id ? Number(form.agent_id) : null,
        beds: form.beds ? Number(form.beds) : null,
        baths: form.baths ? Number(form.baths) : null,
        cars: form.cars ? Number(form.cars) : null,
      }),
    });
    if (res.ok) {
      const { id } = await res.json();
      router.push(`/listings/${id}`);
    } else {
      const data = await res.json();
      setError(data.error || "Something went wrong.");
    }
  }

  function set<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  return (
    <div className="max-w-xl">
      <h1 className="text-2xl font-bold text-[#012169] mb-6">New listing</h1>
      <form onSubmit={handleSubmit} className="bg-white rounded-xl shadow p-6 space-y-4">
        <Field label="Address">
          <input required className="input" value={form.address} onChange={(e) => set("address", e.target.value)} />
        </Field>

        <div className="grid grid-cols-2 gap-4">
          <Field label="Agent">
            <select className="input" value={form.agent_id} onChange={(e) => set("agent_id", e.target.value)}>
              <option value="">Select agent...</option>
              {agents.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Status">
            <select className="input" value={form.status_banner} onChange={(e) => set("status_banner", e.target.value)}>
              {STATUS_OPTIONS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </Field>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <Field label="Price">
            <input className="input" value={form.new_price} onChange={(e) => set("new_price", e.target.value)} placeholder="$249,900" />
          </Field>
          <Field label="Old price (if reduced)">
            <input className="input" value={form.old_price} onChange={(e) => set("old_price", e.target.value)} placeholder="$259,900" />
          </Field>
        </div>

        <div className="grid grid-cols-3 gap-4">
          <Field label="Beds">
            <input className="input" type="number" value={form.beds} onChange={(e) => set("beds", e.target.value)} />
          </Field>
          <Field label="Baths">
            <input className="input" type="number" step="0.5" value={form.baths} onChange={(e) => set("baths", e.target.value)} />
          </Field>
          <Field label="Garage/cars">
            <input className="input" type="number" value={form.cars} onChange={(e) => set("cars", e.target.value)} />
          </Field>
        </div>

        <Field label="Feature highlight (e.g. 4.4 Acres, Pool, No HOA)">
          <input className="input" value={form.feature_highlight} onChange={(e) => set("feature_highlight", e.target.value)} />
        </Field>

        <Field label="Bilingual tagline">
          <input
            className="input"
            value={form.bilingual_tagline}
            onChange={(e) => set("bilingual_tagline", e.target.value)}
            placeholder="YOUR NEXT HOME IS WAITING! / ¡TU PRÓXIMO HOGAR TE ESPERA!"
          />
        </Field>

        <Field label="Open house time (if applicable)">
          <input className="input" value={form.open_house_time} onChange={(e) => set("open_house_time", e.target.value)} placeholder="1-2pm" />
        </Field>

        {error && <p className="text-sm text-red-600">{error}</p>}
        <button type="submit" className="bg-[#012169] text-white rounded-md px-4 py-2 text-sm font-semibold">
          Save listing
        </button>
      </form>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
      {children}
    </div>
  );
}
