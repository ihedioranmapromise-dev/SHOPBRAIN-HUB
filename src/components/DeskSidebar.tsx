"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BrandMark } from "@/components/BrandMark";

type Role = "owner" | "staff";

const NAV: { href: string; emoji: string; label: string; roles: Role[] }[] = [
  { href: "/desk", emoji: "💻", label: "Overview", roles: ["owner", "staff"] },
  { href: "/products", emoji: "📦", label: "Stock", roles: ["owner", "staff"] },
  { href: "/sales", emoji: "🧾", label: "Sales", roles: ["owner", "staff"] },
  { href: "/day-close", emoji: "✅", label: "Day close", roles: ["owner"] },
  { href: "/phone", emoji: "📱", label: "Phone view", roles: ["owner"] },
  { href: "/staff", emoji: "👥", label: "Staff", roles: ["owner"] },
  { href: "/settings", emoji: "⚙️", label: "Settings", roles: ["owner", "staff"] },
];

export function DeskSidebar({
  shopName,
  role,
}: {
  shopName: string;
  role: string;
}) {
  const path = usePathname();
  const r: Role = role === "staff" ? "staff" : "owner";
  const items = NAV.filter((i) => i.roles.includes(r));

  return (
    <aside className="hidden md:flex md:flex-col w-60 shrink-0 bg-navy text-white min-h-screen border-r border-white/5">
      <div className="px-5 pt-6 pb-5 border-b border-white/10">
        <div className="flex items-center gap-3">
          <BrandMark size="sm" />
          <div className="min-w-0">
            <p className="text-[10px] text-gold font-semibold tracking-widest uppercase">
              ShopBrain Desk
            </p>
            <p className="text-sm font-semibold truncate mt-0.5">{shopName}</p>
          </div>
        </div>
        <p className="text-[11px] text-gray-400 mt-3 capitalize">
          Signed in · {role}
        </p>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-0.5">
        {items.map((item) => {
          const active =
            path === item.href ||
            (item.href !== "/desk" && path.startsWith(item.href));
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors ${
                active
                  ? "bg-white/12 text-white font-medium"
                  : "text-gray-400 hover:bg-white/6 hover:text-white"
              }`}
            >
              <span className="text-base w-6 text-center" aria-hidden>
                {item.emoji}
              </span>
              {item.label}
            </Link>
          );
        })}
      </nav>

      {r === "owner" && (
        <div className="px-4 py-4 border-t border-white/10">
          <Link
            href="/phone"
            className="flex items-center justify-center gap-2 rounded-lg bg-gold/15 text-gold text-xs font-semibold py-2.5 hover:bg-gold/25"
          >
            📱 Open owner phone
          </Link>
        </div>
      )}
    </aside>
  );
}
