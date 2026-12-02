import Link from "next/link";
import { queryAll } from "@/lib/db";

interface Agent {
  id: number;
  name: string;
  phone: string | null;
  email: string | null;
  headshot_path: string | null;
}

export default async function AgentsPage() {
  const agents = await queryAll<Agent>("SELECT * FROM agents ORDER BY name");

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-[#012169]">Agents</h1>
        <Link
          href="/agents/new"
          className="bg-[#012169] text-white rounded-md px-4 py-2 text-sm font-semibold hover:bg-[#001a52]"
        >
          + New agent
        </Link>
      </div>

      {agents.length === 0 ? (
        <p className="text-sm text-gray-500">No agents yet. Add your first one.</p>
      ) : (
        <div className="bg-white rounded-xl shadow divide-y">
          {agents.map((a) => (
            <Link
              key={a.id}
              href={`/agents/${a.id}`}
              className="flex items-center justify-between px-5 py-4 hover:bg-gray-50"
            >
              <div>
                <p className="font-semibold text-gray-800">{a.name}</p>
                <p className="text-xs text-gray-500">{a.phone ?? "no phone"} · {a.email ?? "no email"}</p>
              </div>
              <span className="text-xs text-gray-400">{a.headshot_path ? "Photo set" : "No photo"}</span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
