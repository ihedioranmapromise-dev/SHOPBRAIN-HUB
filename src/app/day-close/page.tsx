"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { BrandMark } from "@/components/BrandMark";
import { BottomNav } from "@/components/BottomNav";
import { BackButton } from "@/components/BackButton";
import { DeskSidebar } from "@/components/DeskSidebar";
import { ShopSwitcher } from "@/components/ShopSwitcher";
import { useShop } from "@/lib/shop-context";

type PastClose = {
  id: string;
  close_date: string;
  sales_total: number;
  sales_count: number;
  approved: boolean;
};

export default function DayClosePage() {
  const { active, tick, userId } = useShop();
  const shopId = active?.shop_id ?? null;
  const shopName = active?.shop.name ?? "Shop";
  const role = active?.role ?? "staff";
  const isOwner = role === "owner" || !!active?.permissions.approve_day;

  const [salesTotal, setSalesTotal] = useState(0);
  const [salesCount, setSalesCount] = useState(0);
  const [cash, setCash] = useState(0);
  const [transfer, setTransfer] = useState(0);
  const [credit, setCredit] = useState(0);
  const [collected, setCollected] = useState(0);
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

  async function load() {
    if (!shopId || !isOwner) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const supabase = createClient();
    const start = `${today}T00:00:00`;
    const end = `${today}T23:59:59`;

    const { data: todaySales } = await supabase
      .from("sales")
      .select("id, total, cash_amount, transfer_amount, balance_due")
      .eq("shop_id", shopId)
      .gte("created_at", start)
      .lte("created_at", end);

    const rows = todaySales ?? [];
    setSalesCount(rows.length);
    setSalesTotal(rows.reduce((s, r) => s + Number(r.total || 0), 0));
    setCash(rows.reduce((s, r) => s + Number(r.cash_amount || 0), 0));
    setTransfer(rows.reduce((s, r) => s + Number(r.transfer_amount || 0), 0));
    setCredit(rows.reduce((s, r) => s + Number(r.balance_due || 0), 0));

    const { data: pays } = await supabase
      .from("debt_payments")
      .select("amount")
      .eq("shop_id", shopId)
      .gte("created_at", start)
      .lte("created_at", end);
    setCollected((pays ?? []).reduce((s, p) => s + Number(p.amount || 0), 0));

    const { data: products } = await supabase
      .from("products")
      .select("quantity")
      .eq("shop_id", shopId);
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
      .select("id, approved")
      .eq("shop_id", shopId)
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
      .eq("shop_id", shopId)
      .order("close_date", { ascending: false })
      .limit(14);
    setPast((pastRows as PastClose[]) ?? []);
    setLoading(false);
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shopId, tick, isOwner]);

  const story = useMemo(() => {
    if (salesCount === 0 && collected === 0) {
      return `Quiet day so far at ${shopName}. No sales recorded yet. You can still save the day if the shop is done — or come back after the next sale.`;
    }
    const money = `Money in today: cash ₦${cash.toLocaleString()}, transfer ₦${transfer.toLocaleString()}${credit > 0 ? `, credit given ₦${credit.toLocaleString()}` : ""}${collected > 0 ? `, old debt collected ₦${collected.toLocaleString()}` : ""}.`;
    const stockBit =
      finishedCount > 0 || lowCount > 0
        ? ` Stock watch: ${finishedCount} finished, ${lowCount} low.`
        : " Stock looks steady.";
    return `Here’s ${shopName} today. ${salesCount} sale${salesCount === 1 ? "" : "s"} for ₦${salesTotal.toLocaleString()} in goods. ${money}${stockBit} When this matches the floor, Approve the day and rest easy.`;
  }, [shopName, salesCount, salesTotal, cash, transfer, credit, collected, finishedCount, lowCount]);

  async function saveClose(approve: boolean) {
    if (!shopId || !isOwner) return;
    setSaving(true);
    setError(null);
    const supabase = createClient();
    const payload = {
      shop_id: shopId,
      close_date: today,
      sales_total: salesTotal,
      sales_count: salesCount,
      approved: approve,
      approved_by: approve ? userId : null,
      approved_at: approve ? new Date().toISOString() : null,
      notes: story,
    };
    if (closeId) {
      const { error: err } = await supabase.from("day_closes").update(payload).eq("id", closeId);
      if (err) setError(err.message);
      else {
        setApproved(approve);
        setMsg(approve ? "Day approved. You’re done." : "Snapshot saved.");
      }
    } else {
      const { data, error: err } = await supabase.from("day_closes").insert(payload).select("id").single();
      if (err) setError(err.message);
      else {
        setCloseId(data.id);
        setApproved(approve);
        setMsg(approve ? "Day approved. You’re done." : "Snapshot saved.");
      }
    }
    setSaving(false);
    await load();
  }

  if (!active) {
    return (
      <main className="min-h-screen flex items-center justify-center text-sm text-gray-500">Loading…</main>
    );
  }

  if (!isOwner) {
    return (
      <main className="min-h-screen app-mesh flex items-center justify-center px-4">
        <div className="max-w-sm bg-white rounded-2xl p-6 text-center">
          <p className="text-sm font-semibold text-navy">Owner only</p>
          <Link href="/sales" className="text-sm text-navy underline mt-3 inline-block">Sales</Link>
        </div>
      </main>
    );
  }

  const body = (
    <div className="space-y-4">
      {loading && <p className="text-sm text-gray-500">Loading today’s story…</p>}
      {!loading && (
        <>
          <div className="rounded-2xl bg-white border p-5 shadow-sm">
            <p className="text-[10px] font-semibold text-gold uppercase">End of day · {today}</p>
            <p className="text-sm text-navy leading-relaxed mt-3">{story}</p>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Mini label="Sales" value={String(salesCount)} />
            <Mini label="Goods total" value={`₦${salesTotal.toLocaleString()}`} />
            <Mini label="Cash" value={`₦${cash.toLocaleString()}`} />
            <Mini label="Transfer" value={`₦${transfer.toLocaleString()}`} />
            <Mini label="Credit given" value={`₦${credit.toLocaleString()}`} />
            <Mini label="Debt collected" value={`₦${collected.toLocaleString()}`} />
          </div>
          <div className="rounded-2xl bg-white border p-4">
            <p className="text-sm font-semibold text-navy">
              {approved ? "✅ Day approved" : "Day still open"}
            </p>
          </div>
          {error && <p className="text-sm text-red-600">{error}</p>}
          {msg && <p className="text-sm text-emerald-700">{msg}</p>}
          <button type="button" disabled={saving || approved} onClick={() => saveClose(false)} className="w-full rounded-xl border py-3 text-sm font-semibold disabled:opacity-50">
            Save day snapshot
          </button>
          <button type="button" disabled={saving || approved} onClick={() => saveClose(true)} className="w-full rounded-xl bg-navy text-white py-3.5 text-sm font-semibold disabled:opacity-50">
            {approved ? "Already approved" : "✅ Approve the day — I’m good"}
          </button>
          {past.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-gray-500 uppercase mb-2">Recent days</p>
              <ul className="space-y-2">
                {past.map((d) => (
                  <li key={d.id} className="rounded-xl bg-white border px-4 py-3 flex justify-between text-sm">
                    <div>
                      <p className="font-medium text-navy">{d.close_date}</p>
                      <p className="text-[11px] text-gray-500">{d.sales_count} sales · ₦{Number(d.sales_total).toLocaleString()}</p>
                    </div>
                    <span className={`text-xs font-semibold self-center ${d.approved ? "text-emerald-600" : "text-amber-600"}`}>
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
            <div className="flex justify-between"><BackButton light /><ShopSwitcher light /></div>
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
          <header className="h-14 bg-white border-b flex items-center justify-between px-8">
            <div className="flex items-center gap-4">
              <BackButton />
              <div>
                <h1 className="text-sm font-semibold text-navy">✅ Day close</h1>
                <p className="text-xs text-gray-500">Cash · transfer · credit · approve</p>
              </div>
            </div>
            <ShopSwitcher />
          </header>
          <div className="p-8 max-w-xl">{body}</div>
        </div>
      </div>
    </>
  );
}

function Mini({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-white border p-3">
      <p className="text-[10px] text-gray-500 font-semibold uppercase">{label}</p>
      <p className="text-sm font-bold text-navy mt-0.5">{value}</p>
    </div>
  );
}
