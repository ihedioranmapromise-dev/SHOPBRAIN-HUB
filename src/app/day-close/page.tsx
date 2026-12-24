"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { BrandMark } from "@/components/BrandMark";
import { BottomNav } from "@/components/BottomNav";
import { BackButton } from "@/components/BackButton";
import { DeskSidebar } from "@/components/DeskSidebar";

export default function DayClosePage() {
  const router = useRouter();
  const [shopId, setShopId] = useState<string | null>(null);
  const [shopName, setShopName] = useState("Shop");
  const [role, setRole] = useState("owner");
  const [salesTotal, setSalesTotal] = useState(0);
  const [salesCount, setSalesCount] = useState(0);
  const [approved, setApproved] = useState(false);
  const [closeId, setCloseId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const today = new Date().toISOString().slice(0, 10);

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

    setShopId(membership.shop_id);
    setRole(membership.role);
    setShopName((membership.shops as unknown as { name: string }).name);

    const start = `${today}T00:00:00`;
    const end = `${today}T23:59:59`;

    const { data: todaySales } = await supabase
      .from("sales")
      .select("total")
      .eq("shop_id", membership.shop_id)
      .gte("created_at", start)
      .lte("created_at", end);

    const rows = todaySales ?? [];
    setSalesCount(rows.length);
    setSalesTotal(rows.reduce((s, r) => s + Number(r.total || 0), 0));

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

    setLoading(false);
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function saveClose(approve: boolean) {
    if (!shopId) return;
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
    };

    if (closeId) {
      const { error: err } = await supabase
        .from("day_closes")
        .update(payload)
        .eq("id", closeId);
      if (err) setError(err.message);
      else {
        setApproved(approve);
        setMsg(approve ? "Day approved." : "Day close saved.");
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
        setMsg(approve ? "Day approved." : "Day close saved.");
      }
    }
    setSaving(false);
  }

  const body = (
    <div className="space-y-4">
      {loading && <p className="text-sm text-gray-500">Loading…</p>}
      {!loading && (
        <>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-2xl bg-white border border-gray-100 p-4 shadow-sm">
              <p className="text-[11px] text-gray-500 font-semibold uppercase">Sales today</p>
              <p className="text-2xl font-bold text-navy mt-1">{salesCount}</p>
            </div>
            <div className="rounded-2xl bg-white border border-gray-100 p-4 shadow-sm">
              <p className="text-[11px] text-gray-500 font-semibold uppercase">Total</p>
              <p className="text-2xl font-bold text-navy mt-1">
                ₦{salesTotal.toLocaleString()}
              </p>
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-gray-100 p-4 shadow-sm">
            <p className="text-sm font-semibold text-navy">
              {approved ? "✅ Day approved" : "Day still open"}
            </p>
            <p className="text-xs text-gray-500 mt-1">
              Date: {today}. Owner can Approve the day when numbers look right.
            </p>
          </div>

          {error && (
            <p className="text-sm text-red-600 bg-red-50 rounded-xl px-3 py-2">{error}</p>
          )}
          {msg && (
            <p className="text-sm text-emerald-700 bg-emerald-50 rounded-xl px-3 py-2">{msg}</p>
          )}

          <div className="flex flex-col gap-2">
            <button
              type="button"
              disabled={saving || approved}
              onClick={() => saveClose(false)}
              className="rounded-xl border border-gray-200 bg-white py-3 text-sm font-semibold text-navy disabled:opacity-50"
            >
              Save day totals
            </button>
            <button
              type="button"
              disabled={saving || approved}
              onClick={() => saveClose(true)}
              className="rounded-xl bg-navy text-white py-3 text-sm font-semibold disabled:opacity-50"
            >
              {approved ? "Already approved" : "✅ Approve the day"}
            </button>
          </div>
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
        <BottomNav />
      </main>

      <div className="hidden md:flex min-h-screen bg-[#E8ECF2]">
        <DeskSidebar shopName={shopName} role={role} />
        <div className="flex-1 flex flex-col min-w-0">
          <header className="h-14 bg-white border-b border-gray-200 flex items-center gap-4 px-8">
            <BackButton />
            <div>
              <h1 className="text-sm font-semibold text-navy">✅ Day close</h1>
              <p className="text-xs text-gray-500">Totals & Approve the day</p>
            </div>
          </header>
          <div className="p-8 max-w-xl">{body}</div>
        </div>
      </div>
    </>
  );
}
