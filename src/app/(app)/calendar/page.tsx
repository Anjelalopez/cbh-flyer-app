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

  return (
    <div className="bg-white rounded-xl shadow p-5 mb-6">
      <h2 className="font-semibold text-[#012169] mb-3">Company dates</h2>
      <div className="divide-y mb-4">
        {events.map((ev) => (
          <div key={ev.id} className="flex items-center justify-between py-2 text-sm">
            <span className={ev.active ? "" : "text-gray-400 line-through"}>
              {ev.name} — {MONTH_NAMES[ev.month - 1]} {ev.day}
            </span>
            <div className="flex gap-3">
              <button onClick={() => toggle(ev.id, ev.active)} className="text-xs text-[#012169] underline">
                {ev.active ? "Disable" : "Enable"}
              </button>
              <button onClick={() => remove(ev.id)} className="text-xs text-red-600 underline">
                Delete
              </button>
            </div>
          </div>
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
