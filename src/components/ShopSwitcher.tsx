"use client";

import Link from "next/link";
import { useShop } from "@/lib/shop-context";

export function ShopSwitcher({ light = false }: { light?: boolean }) {
  const { memberships, activeShopId, setActiveShopId, active } = useShop();

  if (memberships.length === 0) return null;

  return (
    <div className="flex items-center gap-2 min-w-0">
      <select
        value={activeShopId ?? ""}
        onChange={(e) => setActiveShopId(e.target.value)}
        className={`max-w-[160px] truncate rounded-lg text-xs font-semibold px-2 py-1.5 outline-none ${
          light
            ? "bg-white/10 text-white border border-white/20"
            : "bg-white text-navy border border-gray-200"
        }`}
      >
        {memberships.map((m) => (
          <option key={m.shop_id} value={m.shop_id} className="text-navy">
            {m.shop.name}
            {m.shop.location_type && m.shop.location_type !== "shop"
              ? ` (${m.shop.location_type})`
              : ""}
          </option>
        ))}
      </select>
      {active?.role === "owner" && (
        <Link
          href="/locations"
          className={`text-[10px] font-semibold shrink-0 ${
            light ? "text-gold" : "text-navy"
          }`}
        >
          Locations
        </Link>
      )}
    </div>
  );
}
