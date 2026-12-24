"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

type Role = "owner" | "staff";

const ALL: { href: string; emoji: string; label: string; roles: Role[] }[] = [
  { href: "/desk", emoji: "💻", label: "Desk", roles: ["owner", "staff"] },
  { href: "/products", emoji: "📦", label: "Stock", roles: ["owner", "staff"] },
  { href: "/sales", emoji: "🧾", label: "Sales", roles: ["owner", "staff"] },
  { href: "/phone", emoji: "📱", label: "Phone", roles: ["owner"] },
  { href: "/settings", emoji: "⚙️", label: "More", roles: ["owner", "staff"] },
];

/** Phone only — hidden on laptop/desktop. Staff never see Phone. */
export function BottomNav({ role = "owner" }: { role?: string }) {
  const path = usePathname();
  const r: Role = role === "staff" ? "staff" : "owner";
  const items = ALL.filter((i) => i.roles.includes(r));

  return (
    <nav className="md:hidden fixed bottom-0 inset-x-0 z-20 border-t border-gray-200/80 bg-white/95 backdrop-blur-md">
      <div className="max-w-lg mx-auto flex justify-around px-1 pt-1.5 pb-2">
        {items.map((item) => {
          const active =
            path === item.href ||
            (item.href !== "/desk" && path.startsWith(item.href));
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center gap-0.5 min-w-[56px] py-1 rounded-lg ${
                active ? "text-navy" : "text-gray-400"
              }`}
            >
              <span className="text-lg leading-none" aria-hidden>
                {item.emoji}
              </span>
              <span
                className={`text-[10px] font-medium ${
                  active ? "text-navy" : "text-gray-400"
                }`}
              >
                {item.label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
