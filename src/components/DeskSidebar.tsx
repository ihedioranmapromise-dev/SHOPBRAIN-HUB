"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BrandMark } from "@/components/BrandMark";
import { ShopSwitcher } from "@/components/ShopSwitcher";
import { useShop } from "@/lib/shop-context";

export function DeskSidebar({
  shopName,
  role,
}: {
  shopName: string;
  role: string;
}) {
  const path = usePathname();
  const { active } = useShop();
  const perms = active?.permissions;

  const nav = [
    { href: "/desk", emoji: "💻", label: "Overview", show: true },
    { href: "/products", emoji: "📦", label: "Stock", show: perms?.view_stock !== false },
    { href: "/sales", emoji: "🧾", label: "Sales", show: perms?.sell !== false },
    { href: "/debt", emoji: "📒", label: "Debt", show: !!perms?.credit || role === "owner" },
    { href: "/day-close", emoji: "✅", label: "Day close", show: !!perms?.approve_day || role === "owner" },
    { href: "/phone", emoji: "📱", label: "Phone view", show: !!perms?.phone || role === "owner" },
    { href: "/staff", emoji: "👥", label: "Staff", show: !!perms?.manage_team || role === "owner" },
    { href: "/locations", emoji: "📍", label: "Locations", show: role === "owner" },
    { href: "/settings", emoji: "⚙️", label: "Settings", show: true },
  ];

  return (
    <aside className="hidden md:flex md:flex-col w-60 shrink-0 bg-navy text-white min-h-screen border-r border-white/5">
      <div className="px-5 pt-6 pb-4 border-b border-white/10 space-y-3">
        <div className="flex items-center gap-3">
          <BrandMark size="sm" />
          <div className="min-w-0">
            <p className="text-[10px] text-gold font-semibold tracking-widest uppercase">
              ShopBrain Desk
            </p>
            <p className="text-sm font-semibold truncate mt-0.5">{shopName}</p>
          </div>
        </div>
        <ShopSwitcher light />
        <p className="text-[11px] text-gray-400 capitalize">
          {active?.display_name || role} · {role}
        </p>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-0.5">
        {nav
          .filter((i) => i.show)
          .map((item) => {
            const activePath =
              path === item.href ||
              (item.href !== "/desk" && path.startsWith(item.href));
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors ${
                  activePath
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
    </aside>
  );
}
