"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { BrandMark } from "@/components/BrandMark";
import { BottomNav } from "@/components/BottomNav";
import { DeskSidebar } from "@/components/DeskSidebar";
import { ShopSwitcher } from "@/components/ShopSwitcher";
import { OperatorGate } from "@/components/OperatorGate";
import { useShop } from "@/lib/shop-context";
import { useOperator } from "@/lib/operator-context";

type ProductRow = {
  id: string;
  name: string;
  unit: string | null;
  quantity: number;
  unit_price: number | null;
  cost_price: number | null;
  locked: boolean;
};

export default function DeskPage() {
  const router = useRouter();
  const { active, loading: shopLoading, tick } = useShop();
  const { operatorLabel } = useOperator();
  const [productCount, setProductCount] = useState(0);
  const [products, setProducts] = useState<ProductRow[]>([]);
  const [salesTotal, setSalesTotal] = useState(0);
  const [salesCount, setSalesCount] = useState(0);
  const [dayStatus, setDayStatus] = useState("Open");
  const [dayLabel, setDayLabel] = useState("");

  const shopId = active?.shop_id;
  const shopName = active?.shop.name ?? "Shop";
  const role = active?.role ?? "staff";

  useEffect(() => {
    if (shopLoading) return;
    if (!active) {
      router.replace("/onboarding");
      return;
    }
    const today = new Date();
    setDayLabel(
      today.toLocaleDateString(undefined, {
        weekday: "long",
        year: "numeric",
        month: "short",
        day: "numeric",
      })
    );
    (async () => {
      const supabase = createClient();
      const iso = today.toISOString().slice(0, 10);
      const start = `${iso}T00:00:00`;
      const end = `${iso}T23:59:59`;

      const { count } = await supabase
        .from("products")
        .select("id", { count: "exact", head: true })
        .eq("shop_id", active.shop_id);
      setProductCount(count ?? 0);

      const { data: recent } = await supabase
        .from("products")
        .select("id, name, unit, quantity, unit_price, cost_price, locked")
        .eq("shop_id", active.shop_id)
        .order("updated_at", { ascending: false })
        .limit(8);
      setProducts((recent as ProductRow[]) ?? []);

      const { data: todaySales } = await supabase
        .from("sales")
        .select("total, voided")
        .eq("shop_id", active.shop_id)
        .gte("created_at", start)
        .lte("created_at", end);

      const valid = (todaySales ?? []).filter((s) => !s.voided);
      setSalesCount(valid.length);
      setSalesTotal(valid.reduce((s, r) => s + Number(r.total || 0), 0));

      const { data: dayClose } = await supabase
        .from("day_closes")
        .select("approved")
        .eq("shop_id", active.shop_id)
        .eq("close_date", iso)
        .maybeSingle();

      setDayStatus(dayClose?.approved ? "Approved · closed" : "Open · not approved");
    })();
  }, [active, shopLoading, tick, router]);

  if (shopLoading || !active) {
    return (
      <main className="min-h-screen flex items-center justify-center text-sm text-gray-500">
        Opening desk…
      </main>
    );
  }

  // Desk modules — no Phone (phone is separate surface)
  const modules = [
    { href: "/products", emoji: "📦", title: "Stock", desc: "This shop only" },
    { href: "/sales", emoji: "🧾", title: "Sales", desc: "Receipts · your name" },
    { href: "/money", emoji: "💰", title: "Money", desc: "Cash · transfer · debt" },
    { href: "/day-close", emoji: "✅", title: "Day close", desc: "Today’s story" },
    { href: "/staff", emoji: "👥", title: "Staff", desc: "Name + password" },
    { href: "/settings", emoji: "⚙️", title: "Settings", desc: "This location" },
  ];

  return (
    <OperatorGate>
      <main className="md:hidden min-h-screen app-mesh pb-24 page-shell">
        <header className="bg-navy text-white px-4 pt-5 pb-6 rounded-b-3xl shadow-lg">
          <div className="max-w-lg mx-auto">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <BrandMark size="sm" />
                <div className="min-w-0">
                  <p className="text-[10px] text-gold font-semibold tracking-wide">💻 DESK · {operatorLabel}</p>
                  <h1 className="font-semibold truncate text-lg">{shopName}</h1>
                </div>
              </div>
              <ShopSwitcher light />
            </div>
            <div className="mt-4 rounded-xl bg-white/10 px-3 py-2.5">
              <p className="text-[10px] text-gray-400">Today · day status</p>
              <p className="text-sm font-semibold text-white">{dayLabel}</p>
              <p className="text-xs text-gold mt-0.5">{dayStatus}</p>
            </div>
            <div className="mt-3 flex gap-2">
              <div className="flex-1 rounded-xl bg-white/10 px-3 py-2.5">
                <p className="text-[10px] text-gray-400">Stock</p>
                <p className="text-lg font-bold">{productCount}</p>
              </div>
              <div className="flex-1 rounded-xl bg-white/10 px-3 py-2.5">
                <p className="text-[10px] text-gray-400">Today ₦</p>
                <p className="text-lg font-bold text-gold">{salesTotal.toLocaleString()}</p>
              </div>
            </div>
          </div>
        </header>

        <div className="max-w-lg mx-auto px-4 pt-5">
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">Desk modules</p>
          <div className="grid grid-cols-2 gap-3">
            {modules.map((m) => (
              <Link
                key={m.href}
                href={m.href}
                className="nav-tab card-lift p-4 hover:ring-1 hover:ring-gold/50"
              >
                <span className="text-2xl">{m.emoji}</span>
                <p className="font-semibold text-navy mt-2 text-sm">{m.title}</p>
                <p className="text-xs text-gray-500 mt-0.5">{m.desc}</p>
              </Link>
            ))}
          </div>
        </div>
        <BottomNav role={role} />
      </main>

      <div className="hidden md:flex min-h-screen bg-[#E8ECF2] page-shell">
        <DeskSidebar shopName={shopName} role={role} />
        <div className="flex-1 flex flex-col min-w-0">
          <header className="h-14 shrink-0 bg-white border-b flex items-center justify-between px-8">
            <div>
              <h1 className="text-sm font-semibold text-navy">Overview · {operatorLabel}</h1>
              <p className="text-xs text-gray-500">{dayLabel} · {dayStatus}</p>
            </div>
            <div className="flex items-center gap-3">
              <ShopSwitcher />
              <Link href="/sales" className="rounded-lg bg-navy text-white text-xs font-semibold px-4 py-2">
                ＋ New sale
              </Link>
            </div>
          </header>

          <div className="flex-1 overflow-auto p-8">
            <div className="grid grid-cols-4 gap-4 mb-8">
              <Kpi label="Stock items" value={String(productCount)} hint="This location only" />
              <Kpi label="Today sales" value={`₦${salesTotal.toLocaleString()}`} hint={`${salesCount} sales`} />
              <Kpi label="Day status" value={dayStatus.startsWith("Approved") ? "Approved" : "Open"} hint={dayLabel} gold={dayStatus.startsWith("Approved")} />
              <Kpi label="At desk" value={operatorLabel} hint={role} gold />
            </div>

            <div className="grid grid-cols-12 gap-6">
              <section className="col-span-8 bg-white rounded-xl border shadow-sm overflow-hidden">
                <div className="flex items-center justify-between px-5 py-3.5 border-b">
                  <div>
                    <h2 className="text-sm font-semibold text-navy">Stock snapshot</h2>
                    <p className="text-xs text-gray-500">Only items in {shopName}</p>
                  </div>
                  <Link href="/products" className="text-xs font-semibold text-navy">Open stock →</Link>
                </div>
                {products.length === 0 ? (
                  <div className="px-5 py-12 text-center text-sm text-gray-500">No stock in this shop yet.</div>
                ) : (
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="bg-gray-50 text-[11px] uppercase text-gray-500">
                        <th className="px-5 py-2.5 text-left">Item</th>
                        <th className="px-3 py-2.5 text-left">Qty</th>
                        <th className="px-3 py-2.5 text-left">Sell</th>
                        <th className="px-5 py-2.5 text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {products.map((p) => (
                        <tr key={p.id} className="hover:bg-gray-50">
                          <td className="px-5 py-3 font-medium text-navy">{p.locked ? "🔒 " : ""}{p.name}</td>
                          <td className="px-3 py-3">{Number(p.quantity)}</td>
                          <td className="px-3 py-3">₦{Number(p.unit_price ?? 0).toLocaleString()}</td>
                          <td className="px-5 py-3 text-right text-[11px] font-semibold">{p.locked ? "Locked" : "Open"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </section>
              <section className="col-span-4 space-y-3">
                {modules.slice(0, 4).map((m) => (
                  <Link key={m.href} href={m.href} className="nav-tab flex items-center gap-3 card-lift px-3 py-3 hover:ring-1 hover:ring-gold/40">
                    <span className="text-lg">{m.emoji}</span>
                    <div>
                      <p className="text-sm font-medium text-navy">{m.title}</p>
                      <p className="text-[11px] text-gray-500">{m.desc}</p>
                    </div>
                  </Link>
                ))}
              </section>
            </div>
          </div>
        </div>
      </div>
    </OperatorGate>
  );
}

function Kpi({ label, value, hint, gold }: { label: string; value: string; hint: string; gold?: boolean }) {
  return (
    <div className="bg-white rounded-xl border shadow-sm px-5 py-4">
      <p className="text-[11px] font-semibold text-gray-500 uppercase">{label}</p>
      <p className={`text-xl font-bold mt-1 truncate ${gold ? "text-gold" : "text-navy"}`}>{value}</p>
      <p className="text-[11px] text-gray-400 mt-1 truncate">{hint}</p>
    </div>
  );
}
