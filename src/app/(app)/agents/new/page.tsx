"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

export default function NewAgentPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [label, setLabel] = useState("call or text");
  const [birthday, setBirthday] = useState("");
  const [hireDate, setHireDate] = useState("");
  const [bio, setBio] = useState("");
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const res = await fetch("/api/agents", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        phone,
        email,
        label,
        birthday: birthday || null,
        hire_date: hireDate || null,
        bio: bio || null,
      }),
    });
    if (res.ok) {
      const { id } = await res.json();
      router.push(`/agents/${id}`);
    } else {
      const data = await res.json();
      setError(data.error || "Something went wrong.");
    }
  }

  return (
    <div className="max-w-md">
      <h1 className="text-2xl font-bold text-[#012169] mb-6">New agent</h1>
      <form onSubmit={handleSubmit} className="bg-white rounded-xl shadow p-6 space-y-4">
        <Field label="Full name">
          <input required value={name} onChange={(e) => setName(e.target.value)} className="input" />
        </Field>
        <Field label="Phone">
          <input value={phone} onChange={(e) => setPhone(e.target.value)} className="input" placeholder="(620) 555-1234" />
        </Field>
        <Field label="Email">
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="input" />
        </Field>
        <Field label="Contact label (shown on flyer)">
          <input value={label} onChange={(e) => setLabel(e.target.value)} className="input" />
        </Field>
        <Field label="Birthday (for birthday flyers)">
          <input type="date" value={birthday} onChange={(e) => setBirthday(e.target.value)} className="input" />
        </Field>
        <Field label="Hire date (for anniversary flyers)">
          <input type="date" value={hireDate} onChange={(e) => setHireDate(e.target.value)} className="input" />
        </Field>
        <Field label="Short bio (for agent spotlight flyers)">
          <textarea value={bio} onChange={(e) => setBio(e.target.value)} className="input" rows={3} />
        </Field>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button type="submit" className="bg-[#012169] text-white rounded-md px-4 py-2 text-sm font-semibold">
          Save agent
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
