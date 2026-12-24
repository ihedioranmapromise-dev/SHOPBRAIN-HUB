"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { BrandMark } from "@/components/BrandMark";
import { BottomNav } from "@/components/BottomNav";
import { BackButton } from "@/components/BackButton";
import { DeskSidebar } from "@/components/DeskSidebar";

type TopItem = { name: string; qty: number; revenue: number };

type PastClose = {
  id: string;
  close_date: string;
  sales_total: number;
  sales_count: number;
  approved: boolean;
};

export default function DayClosePage() {
  const router = useRouter();
  const [shopId, setShopId] = useState<string | null>(null);
  const [shopName, setShopName] = useState("Shop");
  const [role, setRole] = useState("owner");
  const [salesTotal, setSalesTotal] = useState(0);
  const [salesCount, setSalesCount] = useState(0);
  const [topItems, setTopItems] = useState<TopItem[]>([]);
  const [finishedCount, setFinishedCount] = useState(0);
  const [lowCount, setLowCount] = useState(0);
  const [approved, setApproved] = useState(false);
  const [closeId, setCloseId] = useState<string | null>(null);
  const [past, setPast] = useState<PastClose[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const today = new Date().toISOString().slice(0, 10);
  const isOwner = role === "owner";

  async function load() {
    setLoading(true);
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      router.push("/login");
      return;
    }

    const { data: membership } = await supabase
      .from("shop_members")
      .select("shop_id, role, shops(name)")
      .eq("user_id", user.id)
      .limit(1)
      .maybeSingle();

    if (!membership) {
      router.push("/onboarding");
      return;
    }

    if (membership.role !== "owner") {
      setRole(membership.role);
      setShopName((membership.shops as unknown as { name: string }).name);
      setLoading(false);
      return;
    }

    setShopId(membership.shop_id);
    setRole(membership.role);
    setShopName((membership.shops as unknown as { name: string }).name);

    const start = `${today}T00:00:00`;
    const end = `${today}T23:59:59`;

    const { data: todaySales } = await supabase
      .from("sales")
      .select("id, total")
      .eq("shop_id", membership.shop_id)
      .gte("created_at", start)
      .lte("created_at", end);

    const rows = todaySales ?? [];
    setSalesCount(rows.length);
    setSalesTotal(rows.reduce((s, r) => s + Number(r.total || 0), 0));

    const saleIds = rows.map((r) => r.id);
    if (saleIds.length > 0) {
      const { data: items } = await supabase
        .from("sale_items")
        .select("product_name, quantity, line_total")
        .in("sale_id", saleIds);

      const map = new Map<string, TopItem>();
      for (const it of items ?? []) {
        const key = it.product_name;
        const prev = map.get(key) || { name: key, qty: 0, revenue: 0 };
        prev.qty += Number(it.quantity || 0);
        prev.revenue += Number(it.line_total || 0);
        map.set(key, prev);
      }
      const ranked = Array.from(map.values())
        .sort((a, b) => b.revenue - a.revenue)
        .slice(0, 5);
      setTopItems(ranked);
    } else {
      setTopItems([]);
    }

    const { data: products } = await supabase
      .from("products")
      .select("quantity")
      .eq("shop_id", membership.shop_id);

    let finished = 0;
    let low = 0;
    for (const p of products ?? []) {
      const q = Number(p.quantity);
      if (q <= 0) finished += 1;
      else if (q <= 5) low += 1;
    }
    setFinishedCount(finished);
    setLowCount(low);

    const { data: existing } = await supabase
      .from("day_closes")
      .select("id, approved, sales_total, sales_count")
      .eq("shop_id", membership.shop_id)
      .eq("close_date", today)
      .maybeSingle();

    if (existing) {
      setCloseId(existing.id);
      setApproved(existing.approved);
    } else {
      setCloseId(null);
      setApproved(false);
    }

    const { data: pastRows } = await supabase
      .from("day_closes")
      .select("id, close_date, sales_total, sales_count, approved")
      .eq("shop_id", membership.shop_id)
      .order("close_date", { ascending: false })
      .limit(14);

    setPast((pastRows as PastClose[]) ?? []);
    setLoading(false);
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const story = useMemo(() => {
    if (salesCount === 0) {
      return `Today was quiet at ${shopName}. No sales were recorded yet. You can still save or approve the day if the shop is done — or come back after the next sale.`;
    }
    const top =
      topItems.length > 0
        ? ` Top movers: ${topItems
            .slice(0, 3)
            .map((t) => `${t.name} (₦${t.revenue.toLocaleString()})`)
            .join("; ")}.`
        : "";
    const stockBit =
      finishedCount > 0 || lowCount > 0
        ? ` Stock watch: ${finishedCount} finished item${finishedCount === 1 ? "" : "s"}${lowCount ? `, ${lowCount} running low` : ""}.`
        : " Stock looks steady — nothing flagged as finished.";
    return `Here’s how ${shopName} did today. You closed ${salesCount} sale${salesCount === 1 ? "" : "s"} for ₦${salesTotal.toLocaleString()} in total.${top}${stockBit} When this matches what you saw on the floor, Approve the day and rest easy.`;
  }, [shopName, salesCount, salesTotal, topItems, finishedCount, lowCount]);

  async function saveClose(approve: boolean) {
    if (!shopId || !isOwner) return;
    setSaving(true);
    setError(null);
    setMsg(null);
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    const payload = {
      shop_id: shopId,
      close_date: today,
      sales_total: salesTotal,
      sales_count: salesCount,
      approved: approve,
      approved_by: approve ? user?.id ?? null : null,
      approved_at: approve ? new Date().toISOString() : null,
      notes: story,
    };

    if (closeId) {
      const { error: err } = await supabase
        .from("day_closes")
        .update(payload)
        .eq("id", closeId);
      if (err) setError(err.message);
      else {
        setApproved(approve);
        setMsg(
          approve
            ? "Day approved. You can relax — today’s books are sealed."
            : "Day totals saved. Approve when you’re ready."
        );
      }
    } else {
      const { data, error: err } = await supabase
        .from("day_closes")
        .insert(payload)
        .select("id")
        .single();
      if (err) setError(err.message);
      else {
        setCloseId(data.id);
        setApproved(approve);
        setMsg(
          approve
            ? "Day approved. You can relax — today’s books are sealed."
            : "Day totals saved. Approve when you’re ready."
        );
      }
    }
    setSaving(false);
    await load();
  }

  if (!loading && !isOwner) {
    return (
      <main className="min-h-screen app-mesh flex items-center justify-center px-4">
        <div className="max-w-sm bg-white rounded-2xl p-6 text-center shadow-sm">
          <p className="text-sm font-semibold text-navy">Owner only</p>
          <p className="text-xs text-gray-500 mt-2">
            Day close and Approve the day are for the shop owner. Use Sales on the desk.
          </p>
          <Link href="/sales" className="inline-block mt-4 text-sm font-semibold text-navy underline">
            Go to Sales
          </Link>
        </div>
      </main>
    );
  }

  const body = (
    <div className="space-y-4">
      {loading && <p className="text-sm text-gray-500">Loading today’s story…</p>}
      {!loading && (
        <>
          <div className="rounded-2xl bg-white border border-gray-100 p-5 shadow-sm">
            <p className="text-[10px] font-semibold text-gold tracking-wide uppercase">
              End of day · {today}
            </p>
            <p className="text-sm text-navy leading-relaxed mt-3">{story}</p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-2xl bg-white border border-gray-100 p-4 shadow-sm">
              <p className="text-[11px] text-gray-500 font-semibold uppercase">Sales</p>
              <p className="text-2xl font-bold text-navy mt-1">{salesCount}</p>
            </div>
            <div className="rounded-2xl bg-white border border-gray-100 p-4 shadow-sm">
              <p className="text-[11px] text-gray-500 font-semibold uppercase">Total</p>
              <p className="text-2xl font-bold text-navy mt-1">
                ₦{salesTotal.toLocaleString()}
              </p>
            </div>
          </div>

          {topItems.length > 0 && (
            <div className="rounded-2xl bg-white border border-gray-100 p-4 shadow-sm">
              <p className="text-xs font-semibold text-gray-500 mb-2">What moved today</p>
              <ul className="space-y-1.5">
                {topItems.map((t) => (
                  <li key={t.name} className="flex justify-between text-sm">
                    <span className="text-navy truncate">{t.name}</span>
                    <span className="text-gray-600 shrink-0">
                      {t.qty} · ₦{t.revenue.toLocaleString()}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="rounded-2xl bg-white border border-gray-100 p-4 shadow-sm">
            <p className="text-sm font-semibold text-navy">
              {approved ? "✅ Day approved — you’re done" : "Day still open"}
            </p>
            <p className="text-xs text-gray-500 mt-1">
              {approved
                ? "Today’s numbers are sealed. Open a new day tomorrow."
                : "Review the story above. Approve when it matches the floor."}
            </p>
          </div>

          {error && (
            <p className="text-sm text-red-600 bg-red-50 rounded-xl px-3 py-2">{error}</p>
          )}
          {msg && (
            <p className="text-sm text-emerald-800 bg-emerald-50 rounded-xl px-3 py-2">{msg}</p>
          )}

          <div className="flex flex-col gap-2">
            <button
              type="button"
              disabled={saving || approved}
              onClick={() => saveClose(false)}
              className="rounded-xl border border-gray-200 bg-white py-3 text-sm font-semibold text-navy disabled:opacity-50"
            >
              Save day snapshot
            </button>
            <button
              type="button"
              disabled={saving || approved}
              onClick={() => saveClose(true)}
              className="rounded-xl bg-navy text-white py-3.5 text-sm font-semibold disabled:opacity-50"
            >
              {approved ? "Already approved" : "✅ Approve the day — I’m good"}
            </button>
          </div>

          {past.length > 0 && (
            <div className="pt-4">
              <p className="text-xs font-semibold text-gray-500 uppercase mb-2">Recent days</p>
              <ul className="space-y-2">
                {past.map((d) => (
                  <li
                    key={d.id}
                    className="rounded-xl bg-white border border-gray-100 px-4 py-3 flex justify-between text-sm shadow-sm"
                  >
                    <div>
                      <p className="font-medium text-navy">{d.close_date}</p>
                      <p className="text-[11px] text-gray-500">
                        {d.sales_count} sales · ₦{Number(d.sales_total).toLocaleString()}
                      </p>
                    </div>
                    <span
                      className={`text-xs font-semibold self-center ${
                        d.approved ? "text-emerald-600" : "text-amber-600"
                      }`}
                    >
                      {d.approved ? "Approved" : "Saved"}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
    </div>
  );

  return (
    <>
      <main className="md:hidden min-h-screen app-mesh pb-24">
        <header className="bg-navy text-white px-4 py-3">
          <div className="max-w-lg mx-auto">
            <BackButton light />
            <div className="flex items-center gap-2 mt-2">
              <BrandMark size="sm" />
              <div>
                <p className="text-[10px] text-gold font-semibold">✅ DAY CLOSE</p>
                <h1 className="font-semibold text-sm">{shopName}</h1>
              </div>
            </div>
          </div>
        </header>
        <div className="max-w-lg mx-auto px-4 pt-4">{body}</div>
        <BottomNav role={role} />
      </main>

      <div className="hidden md:flex min-h-screen bg-[#E8ECF2]">
        <DeskSidebar shopName={shopName} role={role} />
        <div className="flex-1 flex flex-col min-w-0">
          <header className="h-14 bg-white border-b border-gray-200 flex items-center gap-4 px-8">
            <BackButton />
            <div>
              <h1 className="text-sm font-semibold text-navy">✅ Day close</h1>
              <p className="text-xs text-gray-500">Today’s story & Approve the day</p>
            </div>
          </header>
          <div className="p-8 max-w-xl">{body}</div>
        </div>
      </div>
    </>
  );
}
