"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BrandMark } from "@/components/BrandMark";
import { ShopSwitcher } from "@/components/ShopSwitcher";
import { useShop } from "@/lib/shop-context";
import { useOperator } from "@/lib/operator-context";

export function DeskSidebar({
  shopName,
  role,
}: {
  shopName: string;
  role: string;
}) {
  const path = usePathname();
  const { active } = useShop();
  const { operator, operatorLabel, signOutOperator } = useOperator();
  const perms = operator?.permissions || active?.permissions;

  const nav = [
    { href: "/desk", emoji: "💻", label: "Overview", show: true },
    { href: "/products", emoji: "📦", label: "Stock", show: role === "owner" || perms?.view_stock !== false },
    { href: "/sales", emoji: "🧾", label: "Sales", show: role === "owner" || perms?.sell !== false },
    { href: "/money", emoji: "💰", label: "Money", show: role === "owner" || !!perms?.credit },
    { href: "/orders", emoji: "🛒", label: "Store orders", show: role === "owner" },
    { href: "/reports", emoji: "📊", label: "Reports", show: role === "owner" },
    { href: "/export", emoji: "⬇️", label: "Export", show: role === "owner" },
    { href: "/day-close", emoji: "✅", label: "Day close", show: role === "owner" || !!perms?.approve_day || !!perms?.day_view },
    { href: "/staff", emoji: "👥", label: "Staff", show: role === "owner" || !!perms?.manage_team },
    { href: "/locations", emoji: "📍", label: "Locations", show: role === "owner" },
    { href: "/settings", emoji: "⚙️", label: "Settings", show: role === "owner" },
  ];

  return (
    <aside className="hidden md:flex md:flex-col w-60 shrink-0 bg-navy text-white min-h-screen border-r border-white/5">
      <div className="px-5 pt-6 pb-4 border-b border-white/10 space-y-3">
        <div className="flex items-center gap-3">
          <BrandMark size="sm" />
          <div className="min-w-0">
            <p className="text-[10px] text-teal-300 font-semibold tracking-widest uppercase">ShopBrain</p>
            <p className="text-sm font-semibold truncate mt-0.5">{shopName}</p>
          </div>
        </div>
        <ShopSwitcher light />
        <div className="rounded-lg bg-white/8 px-3 py-2">
          <p className="text-[10px] text-gray-400 uppercase tracking-wide">At desk</p>
          <p className="text-sm font-semibold text-teal-300 truncate">{operatorLabel}</p>
          {operator && (
            <button type="button" onClick={signOutOperator} className="text-[10px] text-gray-400 underline mt-1 hover:text-white">
              Switch person
            </button>
          )}
        </div>
      </div>
      <nav className="flex-1 px-3 py-4 space-y-0.5 overflow-y-auto">
        {nav
          .filter((i) => i.show)
          .map((item) => {
            const activePath =
              path === item.href || (item.href !== "/desk" && path.startsWith(item.href));
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`nav-tab flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm ${
                  activePath
                    ? "nav-tab-active bg-white/15 text-white font-semibold ring-1 ring-teal-400/40"
                    : "text-gray-400 hover:bg-white/10 hover:text-white"
                }`}
              >
                <span className="text-base w-6 text-center">{item.emoji}</span>
                {item.label}
              </Link>
            );
          })}
      </nav>
      <div className="px-5 py-3 text-[10px] text-gray-500 border-t border-white/10 space-y-1">
        <Link href="/about" className="block hover:text-white">About</Link>
        <Link href="/support" className="block hover:text-white">Support</Link>
      </div>
    </aside>
  );
}
