"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

const links = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/listings", label: "Listings" },
  { href: "/agents", label: "Agents" },
  { href: "/flyers", label: "Flyers" },
  { href: "/calendar", label: "Calendar" },
  { href: "/settings/canva", label: "Canva connection" },
  { href: "/settings/social", label: "Social posting" },
];

export default function Nav() {
  const pathname = usePathname();
  const router = useRouter();

  async function logout() {
    await fetch("/api/logout", { method: "POST" });
    router.push("/login");
  }

  return (
    <nav className="bg-[#012169] text-white">
      <div className="max-w-5xl mx-auto px-4 flex items-center justify-between h-14">
        <div className="flex items-center gap-6">
          <span className="font-bold text-sm tracking-wide">CBH FLYER TOOL</span>
          <div className="flex gap-4 text-sm">
            {links.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className={`hover:text-gray-200 ${
                  pathname.startsWith(l.href) ? "text-white font-semibold underline underline-offset-4" : "text-gray-300"
                }`}
              >
                {l.label}
              </Link>
            ))}
          </div>
        </div>
        <button onClick={logout} className="text-xs text-gray-300 hover:text-white">
          Log out
        </button>
      </div>
    </nav>
  );
}
