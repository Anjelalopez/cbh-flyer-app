"use client";
import { useEffect, useState } from "react";

interface CalendarEntry {
  date: string;
  kind: "birthday" | "anniversary" | "holiday";
  title: string;
  subjectType: "agent" | "company" | null;
  subjectId: number | null;
  agentName?: string;
  agentPhone?: string | null;
  agentEmail?: string | null;
  years?: number;
}

interface CompanyEvent {
  id: number;
  name: string;
  month: number;
  day: number;
  active: boolean;
  canva_template_url: string | null;
  canva_template_updated_at: string | null;
}

/** Flags a template link as probably stale once it's over ~10 months old (CB's designs refresh yearly). */
function isLikelyStale(updatedAt: string | null): boolean {
  if (!updatedAt) return false;
  const ageDays = (Date.now() - new Date(updatedAt).getTime()) / (1000 * 60 * 60 * 24);
  return ageDays > 300;
}

const KIND_STYLES: Record<string, string> = {
  birthday: "bg-blue-50 text-blue-800",
  anniversary: "bg-purple-50 text-purple-800",
  holiday: "bg-amber-50 text-amber-800",
};

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

function formatDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return `${MONTH_NAMES[m - 1]} ${d}, ${y}`;
}

export default function CalendarPage() {
  const [entries, setEntries] = useState<CalendarEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [showManage, setShowManage] = useState(false);
  const [events, setEvents] = useState<CompanyEvent[]>([]);

  async function load() {
    setLoading(true);
    const res = await fetch("/api/flyer-calendar");
    setEntries(await res.json());
    setLoading(false);
  }

  async function loadEvents() {
    const res = await fetch("/api/company-events");
    setEvents(await res.json());
  }

  useEffect(() => {
    load();
    loadEvents();
  }, []);

  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <h1 className="text-2xl font-bold text-[#012169]">Flyer Calendar</h1>
        <button
          onClick={() => setShowManage((v) => !v)}
          className="text-sm text-[#012169] underline underline-offset-4"
        >
          {showManage ? "Hide company dates" : "Manage company dates"}
        </button>
      </div>
      <p className="text-sm text-gray-500 mb-6">
        Every agent birthday, work anniversary, and company date for the next 12 months, so nothing gets missed.
      </p>

      {showManage && (
        <ManageCompanyEvents
          events={events}
          onChange={() => {
            loadEvents();
            load();
          }}
        />
      )}

      {loading ? (
        <p className="text-sm text-gray-500">Loading...</p>
      ) : entries.length === 0 ? (
        <p className="text-sm text-gray-500">
          Nothing scheduled yet. Add agent birthdays and hire dates on their profile pages.
        </p>
      ) : (
        <div className="bg-white rounded-xl shadow divide-y">
          {entries.map((e, i) => (
            <div key={i} className="flex items-center justify-between px-5 py-3">
              <div>
                <span className={`text-xs font-semibold rounded px-2 py-0.5 mr-2 ${KIND_STYLES[e.kind]}`}>
                  {e.kind === "birthday" ? "Birthday" : e.kind === "anniversary" ? "Anniversary" : "Company date"}
                </span>
                <span className="font-semibold text-gray-800">{e.title}</span>
                {(e.agentPhone || e.agentEmail) && (
                  <span className="text-xs text-gray-500 ml-2">
                    {e.agentPhone ?? ""}
                    {e.agentPhone && e.agentEmail ? " · " : ""}
                    {e.agentEmail ?? ""}
                  </span>
                )}
              </div>
              <span className="text-sm text-gray-500 whitespace-nowrap ml-4">{formatDate(e.date)}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function ManageCompanyEvents({ events, onChange }: { events: CompanyEvent[]; onChange: () => void }) {
  const [name, setName] = useState("");
  const [month, setMonth] = useState("1");
  const [day, setDay] = useState("1");

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    await fetch("/api/company-events", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, month: Number(month), day: Number(day) }),
    });
    setName("");
    onChange();
  }

  async function toggle(id: number, active: boolean) {
    await fetch(`/api/company-events/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ active: !active }),
    });
    onChange();
  }

  async function remove(id: number) {
    await fetch(`/api/company-events/${id}`, { method: "DELETE" });
    onChange();
  }

  async function saveTemplateLink(id: number, url: string) {
    await fetch(`/api/company-events/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ canva_template_url: url }),
    });
    onChange();
  }

  return (
    <div className="bg-white rounded-xl shadow p-5 mb-6">
      <h2 className="font-semibold text-[#012169] mb-1">Company dates</h2>
      <p className="text-xs text-gray-500 mb-3">
        Optionally link a Canva template to any date (e.g. a Coldwell Banker corporate holiday post from CBdesk) —
        it'll be ready to use once the automatic flyer system is built.
      </p>
      <div className="divide-y mb-4">
        {events.map((ev) => (
          <CompanyEventRow
            key={ev.id}
            event={ev}
            onToggle={() => toggle(ev.id, ev.active)}
            onDelete={() => remove(ev.id)}
            onSaveTemplateLink={(url) => saveTemplateLink(ev.id, url)}
          />
        ))}
      </div>
      <form onSubmit={add} className="flex flex-wrap items-end gap-2">
        <div>
          <label className="block text-xs text-gray-600 mb-1">Name</label>
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Office Anniversary" />
        </div>
        <div>
          <label className="block text-xs text-gray-600 mb-1">Month</label>
          <select className="input" value={month} onChange={(e) => setMonth(e.target.value)}>
            {MONTH_NAMES.map((m, i) => (
              <option key={m} value={i + 1}>
                {m}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs text-gray-600 mb-1">Day</label>
          <input type="number" min={1} max={31} className="input w-20" value={day} onChange={(e) => setDay(e.target.value)} />
        </div>
        <button type="submit" className="bg-[#012169] text-white rounded-md px-4 py-2 text-sm font-semibold h-fit">
          Add date
        </button>
      </form>
    </div>
  );
}

function CompanyEventRow({
  event,
  onToggle,
  onDelete,
  onSaveTemplateLink,
}: {
  event: CompanyEvent;
  onToggle: () => void;
  onDelete: () => void;
  onSaveTemplateLink: (url: string) => void;
}) {
  const [editingLink, setEditingLink] = useState(false);
  const [linkValue, setLinkValue] = useState(event.canva_template_url ?? "");
  const stale = isLikelyStale(event.canva_template_updated_at);

  function save() {
    onSaveTemplateLink(linkValue.trim());
    setEditingLink(false);
  }

  return (
    <div className="py-2 text-sm">
      <div className="flex items-center justify-between">
        <span className={event.active ? "" : "text-gray-400 line-through"}>
          {event.name} — {MONTH_NAMES[event.month - 1]} {event.day}
        </span>
        <div className="flex gap-3">
          <button onClick={onToggle} className="text-xs text-[#012169] underline">
            {event.active ? "Disable" : "Enable"}
          </button>
          <button onClick={onDelete} className="text-xs text-red-600 underline">
            Delete
          </button>
        </div>
      </div>

      <div className="mt-1 flex items-center gap-2 text-xs">
        {editingLink ? (
          <>
            <input
              autoFocus
              className="input flex-1 py-1"
              placeholder="Paste the Canva template link"
              value={linkValue}
              onChange={(e) => setLinkValue(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && save()}
            />
            <button onClick={save} className="text-[#012169] font-semibold">
              Save
            </button>
            <button onClick={() => setEditingLink(false)} className="text-gray-400">
              Cancel
            </button>
          </>
        ) : event.canva_template_url ? (
          <>
            <a href={event.canva_template_url} target="_blank" rel="noreferrer" className="text-[#012169] underline truncate max-w-xs">
              Canva template linked
            </a>
            {stale && (
              <span className="text-amber-700 bg-amber-50 rounded px-1.5 py-0.5">
                Probably last year's — check for {new Date().getFullYear()}'s version
              </span>
            )}
            <button onClick={() => setEditingLink(true)} className="text-gray-500 underline">
              Update link
            </button>
          </>
        ) : (
          <button onClick={() => setEditingLink(true)} className="text-gray-400 underline">
            + Link a Canva template
          </button>
        )}
      </div>
    </div>
  );
}
