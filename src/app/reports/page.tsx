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

type SaleRow = {
  id: string;
  total: number;
  cash_amount: number | null;
  transfer_amount: number | null;
  balance_due: number | null;
  voided: boolean | null;
  created_at: string;
  customer_name: string | null;
  receipt_number: string | null;
  operator_name: string | null;
};

export default function ReportsPage() {
  const { active, tick } = useShop();
  const [sales, setSales] = useState<SaleRow[]>([]);
  const [from, setFrom] = useState(() => {
    const d = new Date();
    d.setFullYear(d.getFullYear() - 1);
    return d.toISOString().slice(0, 10);
  });
  const [to, setTo] = useState(() => new Date().toISOString().slice(0, 10));
  const [q, setQ] = useState("");
  const [lowStock, setLowStock] = useState(0);
  const [threshold, setThreshold] = useState(5);

  const shopId = active?.shop_id;
  const shopName = active?.shop.name ?? "Shop";
  const role = active?.role ?? "owner";

  useEffect(() => {
    if (!shopId) return;
    (async () => {
      const supabase = createClient();
      const fromIso = new Date(from + "T00:00:00").toISOString();
      const toIso = new Date(to + "T23:59:59").toISOString();

      const { data } = await supabase
        .from("sales")
        .select(
          "id, total, cash_amount, transfer_amount, balance_due, voided, created_at, customer_name, receipt_number, operator_name"
        )
        .eq("shop_id", shopId)
        .gte("created_at", fromIso)
        .lte("created_at", toIso)
        .order("created_at", { ascending: false })
        .limit(2000);

      setSales((data as SaleRow[]) ?? []);

      const { data: shop } = await supabase
        .from("shops")
        .select("low_stock_threshold")
        .eq("id", shopId)
        .single();
      const th = Number(shop?.low_stock_threshold ?? 5);
      setThreshold(th);

      const { data: products } = await supabase
        .from("products")
        .select("quantity")
        .eq("shop_id", shopId);
      setLowStock((products ?? []).filter((p) => Number(p.quantity) <= th).length);
    })();
  }, [shopId, tick, from, to]);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return sales.filter((s) => {
      if (s.voided) return false;
      if (!term) return true;
      return (
        (s.receipt_number || "").toLowerCase().includes(term) ||
        (s.customer_name || "").toLowerCase().includes(term) ||
        (s.operator_name || "").toLowerCase().includes(term) ||
        String(s.total).includes(term)
      );
    });
  }, [sales, q]);

  const stats = useMemo(() => {
    let total = 0;
    let cash = 0;
    let transfer = 0;
    let credit = 0;
    for (const s of filtered) {
      total += Number(s.total || 0);
      cash += Number(s.cash_amount || 0);
      transfer += Number(s.transfer_amount || 0);
      credit += Number(s.balance_due || 0);
    }
    return { total, cash, transfer, credit, count: filtered.length };
  }, [filtered]);

  if (!active) {
    return <main className="min-h-screen flex items-center justify-center text-sm">…</main>;
  }

  const body = (
    <div className="space-y-4 page-shell">
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="text-[10px] font-semibold text-gray-500">From</label>
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="w-full rounded-xl border px-2 py-2 text-sm" />
        </div>
        <div>
          <label className="text-[10px] font-semibold text-gray-500">To</label>
          <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="w-full rounded-xl border px-2 py-2 text-sm" />
        </div>
      </div>
      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Search receipt, customer, staff…"
        className="w-full rounded-xl border px-3 py-2.5 text-sm"
      />

      <div className="grid grid-cols-2 gap-3">
        <div className="card-lift p-4">
          <p className="text-[10px] uppercase text-gray-500 font-semibold">Sales</p>
          <p className="text-xl font-bold text-navy">₦{stats.total.toLocaleString()}</p>
          <p className="text-[11px] text-gray-400">{stats.count} receipts</p>
        </div>
        <div className="card-lift p-4">
          <p className="text-[10px] uppercase text-gray-500 font-semibold">Cash</p>
          <p className="text-lg font-bold text-emerald-700">₦{stats.cash.toLocaleString()}</p>
        </div>
        <div className="card-lift p-4">
          <p className="text-[10px] uppercase text-gray-500 font-semibold">Transfer</p>
          <p className="text-lg font-bold text-sky-700">₦{stats.transfer.toLocaleString()}</p>
        </div>
        <div className="card-lift p-4">
          <p className="text-[10px] uppercase text-gray-500 font-semibold">Credit open</p>
          <p className="text-lg font-bold text-amber-700">₦{stats.credit.toLocaleString()}</p>
        </div>
      </div>

      <div className="card-lift p-4">
        <p className="text-sm font-semibold text-navy">Low stock (≤ {threshold})</p>
        <p className="text-2xl font-bold text-navy">{lowStock}</p>
      </div>

      <div className="card-lift overflow-hidden">
        <p className="text-sm font-semibold text-navy px-4 pt-4">Ledger</p>
        <div className="max-h-80 overflow-y-auto divide-y">
          {filtered.slice(0, 100).map((s) => (
            <a
              key={s.id}
              href={`/receipt/${s.id}`}
              className="block px-4 py-3 hover:bg-teal-50/50 transition-colors"
            >
              <div className="flex justify-between text-sm">
                <span className="font-medium text-navy">{s.receipt_number || s.id.slice(0, 8)}</span>
                <span className="font-bold">₦{Number(s.total).toLocaleString()}</span>
              </div>
              <p className="text-[11px] text-gray-500">
                {new Date(s.created_at).toLocaleString()}
                {s.customer_name ? ` · ${s.customer_name}` : ""}
                {s.operator_name ? ` · ${s.operator_name}` : ""}
              </p>
            </a>
          ))}
          {filtered.length === 0 && (
            <p className="px-4 py-6 text-sm text-gray-400">No sales in this range</p>
          )}
        </div>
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
              <h1 className="text-sm font-semibold text-navy">Reports · analytics</h1>
            </div>
            <ShopSwitcher />
          </header>
          <div className="p-8 max-w-xl">{body}</div>
        </div>
      </div>
    </OperatorGate>
  );
}
