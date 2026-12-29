"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { BrandMark } from "@/components/BrandMark";
import { BackButton } from "@/components/BackButton";
import { DeskSidebar } from "@/components/DeskSidebar";
import { ShopSwitcher } from "@/components/ShopSwitcher";
import { OperatorGate } from "@/components/OperatorGate";
import { BottomNav } from "@/components/BottomNav";
import { useShop } from "@/lib/shop-context";

export default function ReportsPage() {
  const { active, tick } = useShop();
  const [salesTotal, setSalesTotal] = useState(0);
  const [salesCount, setSalesCount] = useState(0);
  const [creditOpen, setCreditOpen] = useState(0);
  const [lowStock, setLowStock] = useState(0);
  const [top, setTop] = useState<{ name: string; qty: number }[]>([]);

  const shopId = active?.shop_id;
  const shopName = active?.shop.name ?? "Shop";
  const role = active?.role ?? "owner";

  useEffect(() => {
    if (!shopId) return;
    (async () => {
      const supabase = createClient();
      const start = new Date();
      start.setDate(1);
      start.setHours(0, 0, 0, 0);

      const { data: sales } = await supabase
        .from("sales")
        .select("id, total, balance_due, voided, created_at")
        .eq("shop_id", shopId)
        .gte("created_at", start.toISOString());

      const valid = (sales ?? []).filter((s) => !s.voided);
      setSalesCount(valid.length);
      setSalesTotal(valid.reduce((a, s) => a + Number(s.total || 0), 0));
      setCreditOpen(valid.reduce((a, s) => a + Number(s.balance_due || 0), 0));

      const { data: products } = await supabase
        .from("products")
        .select("id, name, quantity, low_stock_threshold")
        .eq("shop_id", shopId);
      setLowStock(
        (products ?? []).filter(
          (p) => Number(p.quantity) <= Number((p as { low_stock_threshold?: number }).low_stock_threshold ?? 5)
        ).length
      );

      const { data: items } = await supabase
        .from("sale_items")
        .select("product_name, quantity, sale_id");
      const map = new Map<string, number>();
      for (const it of items ?? []) {
        map.set(it.product_name, (map.get(it.product_name) || 0) + Number(it.quantity));
      }
      setTop(
        Array.from(map.entries())
          .map(([name, qty]) => ({ name, qty }))
          .sort((a, b) => b.qty - a.qty)
          .slice(0, 8)
      );
    })();
  }, [shopId, tick]);

  if (!active) {
    return <main className="min-h-screen flex items-center justify-center text-sm">…</main>;
  }

  const body = (
    <div className="space-y-4 page-shell">
      <p className="text-xs text-gray-500">This month · {shopName}</p>
      <div className="grid grid-cols-2 gap-3">
        <div className="card-lift p-4">
          <p className="text-[10px] uppercase text-gray-500 font-semibold">Sales</p>
          <p className="text-xl font-bold text-navy">₦{salesTotal.toLocaleString()}</p>
          <p className="text-[11px] text-gray-400">{salesCount} receipts</p>
        </div>
        <div className="card-lift p-4">
          <p className="text-[10px] uppercase text-gray-500 font-semibold">Credit open</p>
          <p className="text-xl font-bold text-amber-700">₦{creditOpen.toLocaleString()}</p>
        </div>
        <div className="card-lift p-4 col-span-2">
          <p className="text-[10px] uppercase text-gray-500 font-semibold">Low stock items</p>
          <p className="text-xl font-bold text-navy">{lowStock}</p>
        </div>
      </div>
      <div className="card-lift p-4">
        <p className="text-sm font-semibold text-navy mb-2">Top items (all sales)</p>
        <ul className="space-y-1">
          {top.map((t) => (
            <li key={t.name} className="flex justify-between text-sm">
              <span className="truncate">{t.name}</span>
              <span className="font-semibold">{t.qty}</span>
            </li>
          ))}
          {top.length === 0 && <li className="text-xs text-gray-400">No sales yet</li>}
        </ul>
      </div>
    </div>
  );

  return (
    <OperatorGate>
      <main className="md:hidden min-h-screen app-mesh pb-24">
        <header className="bg-navy text-white px-4 py-3 flex items-center gap-2">
          <BackButton light />
          <BrandMark size="sm" />
          <h1 className="font-semibold text-sm">Reports</h1>
        </header>
        <div className="px-4 pt-4">{body}</div>
        <BottomNav role={role} />
      </main>
      <div className="hidden md:flex min-h-screen desk-canvas-reports">
        <DeskSidebar shopName={shopName} role={role} />
        <div className="flex-1">
          <header className="h-14 bg-white/80 backdrop-blur border-b flex items-center justify-between px-8">
            <div className="flex items-center gap-3">
              <BackButton />
              <h1 className="text-sm font-semibold text-navy">Reports</h1>
            </div>
            <ShopSwitcher />
          </header>
          <div className="p-8 max-w-lg">{body}</div>
        </div>
      </div>
    </OperatorGate>
  );
}
