"use client";
import { useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";

interface Agent {
  id: number;
  name: string;
  phone: string | null;
  email: string | null;
  label: string | null;
  headshot_path: string | null;
  birthday: string | null;
  hire_date: string | null;
  bio: string | null;
}

/** Postgres DATE columns round-trip as full ISO timestamps; <input type="date"> wants just YYYY-MM-DD. */
function toDateInputValue(value: string | null): string {
  return value ? value.slice(0, 10) : "";
}

export default function EditAgentPage() {
  const params = useParams();
  const router = useRouter();
  const id = params.id as string;
  const [agent, setAgent] = useState<Agent | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetch(`/api/agents/${id}`)
      .then((r) => r.json())
      .then(setAgent);
  }, [id]);

  async function save() {
    if (!agent) return;
    setSaving(true);
    await fetch(`/api/agents/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(agent),
    });
    setSaving(false);
  }

  async function uploadHeadshot(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !agent) return;
    setUploading(true);
    const form = new FormData();
    form.append("file", file);
    const res = await fetch(`/api/agents/${id}/headshot`, { method: "POST", body: form });
    setUploading(false);
    if (res.ok) {
      const data = await res.json();
      setAgent({ ...agent, headshot_path: data.croppedUrl });
    }
  }

  async function removeAgent() {
    if (!confirm("Delete this agent?")) return;
    await fetch(`/api/agents/${id}`, { method: "DELETE" });
    router.push("/agents");
  }

  if (!agent) return <p className="text-sm text-gray-500">Loading...</p>;

  return (
    <div className="max-w-md">
      <h1 className="text-2xl font-bold text-[#012169] mb-6">Edit agent</h1>
      <div className="bg-white rounded-xl shadow p-6 space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Headshot</label>
          <div className="flex items-center gap-4">
            {agent.headshot_path ? (
              <img src={agent.headshot_path} className="w-20 h-20 rounded-full object-cover" />
            ) : (
              <div className="w-20 h-20 rounded-full bg-gray-100 flex items-center justify-center text-[10px] text-gray-400">
                No photo
              </div>
            )}
            <button
              onClick={() => fileRef.current?.click()}
              className="text-xs border border-gray-300 rounded px-3 py-1.5"
              disabled={uploading}
            >
              {uploading ? "Uploading..." : "Upload headshot"}
            </button>
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={uploadHeadshot} />
          </div>
        </div>

        <Field label="Full name">
          <input className="input" value={agent.name} onChange={(e) => setAgent({ ...agent, name: e.target.value })} />
        </Field>
        <Field label="Phone">
          <input
            className="input"
            value={agent.phone ?? ""}
            onChange={(e) => setAgent({ ...agent, phone: e.target.value })}
          />
        </Field>
        <Field label="Email">
          <input
            className="input"
            value={agent.email ?? ""}
            onChange={(e) => setAgent({ ...agent, email: e.target.value })}
          />
        </Field>
        <Field label="Contact label (shown on flyer)">
          <input
            className="input"
            value={agent.label ?? ""}
            onChange={(e) => setAgent({ ...agent, label: e.target.value })}
          />
        </Field>
        <Field label="Birthday (for birthday flyers)">
          <input
            type="date"
            className="input"
            value={toDateInputValue(agent.birthday)}
            onChange={(e) => setAgent({ ...agent, birthday: e.target.value || null })}
          />
        </Field>
        <Field label="Hire date (for anniversary flyers)">
          <input
            type="date"
            className="input"
            value={toDateInputValue(agent.hire_date)}
            onChange={(e) => setAgent({ ...agent, hire_date: e.target.value || null })}
          />
        </Field>
        <Field label="Short bio (for agent spotlight flyers)">
          <textarea
            className="input"
            rows={3}
            value={agent.bio ?? ""}
            onChange={(e) => setAgent({ ...agent, bio: e.target.value || null })}
          />
        </Field>

        <div className="flex gap-3 pt-2">
          <button onClick={save} disabled={saving} className="bg-[#012169] text-white rounded-md px-4 py-2 text-sm font-semibold">
            {saving ? "Saving..." : "Save changes"}
          </button>
          <button onClick={removeAgent} className="text-sm text-red-600">
            Delete agent
          </button>
        </div>
      </div>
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
