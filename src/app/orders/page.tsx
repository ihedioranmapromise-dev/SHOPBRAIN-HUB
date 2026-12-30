"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { BrandMark } from "@/components/BrandMark";
import { BackButton } from "@/components/BackButton";
import { DeskSidebar } from "@/components/DeskSidebar";
import { ShopSwitcher } from "@/components/ShopSwitcher";
import { OperatorGate } from "@/components/OperatorGate";
import { useShop } from "@/lib/shop-context";
import { buildReceiptNumber } from "@/lib/receipt";
import { copyText } from "@/lib/clipboard";
import { normalizeStoreSlug } from "@/lib/validation";

type Order = {
  id: string;
  customer_name: string;
  customer_phone: string | null;
  total: number;
  status: string;
  created_at: string;
  receipt_sale_id: string | null;
};

export default function OrdersPage() {
  const { active, userId, tick, refresh } = useShop();
  const [orders, setOrders] = useState<Order[]>([]);
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [storeEnabled, setStoreEnabled] = useState(false);
  const [storeSlug, setStoreSlug] = useState("");
  const [savingSetup, setSavingSetup] = useState(false);
  const [copied, setCopied] = useState(false);

  const shopId = active?.shop_id;
  const shopName = active?.shop.name ?? "Shop";

  const storeUrl =
    typeof window !== "undefined" && storeSlug && storeEnabled
      ? `${window.location.origin}/store/${storeSlug}`
      : storeSlug && storeEnabled
        ? `https://shopbrain-hub.vercel.app/store/${storeSlug}`
        : "";

  async function loadSetup() {
    if (!shopId) return;
    const supabase = createClient();
    const { data } = await supabase
      .from("shops")
      .select("store_enabled, store_slug")
      .eq("id", shopId)
      .single();
    if (data) {
      setStoreEnabled(!!data.store_enabled);
      setStoreSlug(data.store_slug || "");
    }
  }

  async function loadOrders() {
    if (!shopId) return;
    const supabase = createClient();
    const { data, error: err } = await supabase
      .from("store_orders")
      .select("id, customer_name, customer_phone, total, status, created_at, receipt_sale_id")
      .eq("shop_id", shopId)
      .order("created_at", { ascending: false })
      .limit(50);
    if (err) {
      setError(
        err.message.includes("store_orders")
          ? "Run migrate_v8_storefront_complete.sql in Supabase"
          : err.message
      );
      return;
    }
    setError(null);
    setOrders((data as Order[]) ?? []);
  }

  useEffect(() => {
    loadSetup();
    loadOrders();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shopId, tick]);

  async function saveSetup(e: React.FormEvent) {
    e.preventDefault();
    if (!shopId) return;
    setSavingSetup(true);
    setError(null);
    setMsg(null);
    const slug = normalizeStoreSlug(storeSlug);
    if (storeEnabled && !slug) {
      setError("Enter a store link name (slug) before going live");
      setSavingSetup(false);
      return;
    }
    const supabase = createClient();
    const { error: err } = await supabase
      .from("shops")
      .update({
        store_enabled: storeEnabled,
        store_slug: storeEnabled ? slug : null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", shopId);
    setSavingSetup(false);
    if (err) {
      if (err.message.includes("unique") || err.message.includes("duplicate")) {
        setError("That store link is already taken — choose another slug");
      } else if (err.message.includes("store_")) {
        setError("Run migrate_v8_storefront_complete.sql in Supabase");
      } else {
        setError(err.message);
      }
      return;
    }
    setStoreSlug(slug);
    setMsg(storeEnabled ? "Store is live" : "Store turned off");
    await refresh();
  }

  async function copyLiveUrl() {
    if (!storeUrl) return;
    const ok = await copyText(storeUrl);
    setCopied(ok);
    setTimeout(() => setCopied(false), 2000);
  }

  async function approve(orderId: string) {
    if (!shopId) return;
    setError(null);
    const supabase = createClient();
    const { data: items } = await supabase
      .from("store_order_items")
      .select("product_id, product_name, quantity, unit_price, line_total")
      .eq("order_id", orderId);

    const order = orders.find((o) => o.id === orderId);
    if (!order) return;

    for (const line of items ?? []) {
      if (!line.product_id) continue;
      const { data: prod } = await supabase
        .from("products")
        .select("quantity")
        .eq("id", line.product_id)
        .single();
      if (!prod || Number(prod.quantity) < Number(line.quantity)) {
        setError(`Not enough stock for ${line.product_name}`);
        return;
      }
    }

    const receipt_number = buildReceiptNumber(shopName);
    const { data: sale, error: saleErr } = await supabase
      .from("sales")
      .insert({
        shop_id: shopId,
        created_by: userId,
        total: order.total,
        customer_name: order.customer_name,
        cash_amount: 0,
        transfer_amount: 0,
        amount_paid: 0,
        balance_due: order.total,
        receipt_number,
        note: `Store order · ${order.customer_phone || ""}`,
        payment_method: "credit",
        operator_name: "Store",
      })
      .select("id")
      .single();

    if (saleErr || !sale) {
      setError(saleErr?.message || "Sale failed");
      return;
    }

    await supabase.from("sale_items").insert(
      (items ?? []).map((l) => ({
        sale_id: sale.id,
        product_id: l.product_id,
        product_name: l.product_name,
        quantity: l.quantity,
        unit_price: l.unit_price,
        line_total: l.line_total,
      }))
    );

    for (const line of items ?? []) {
      if (!line.product_id) continue;
      const { data: prod } = await supabase
        .from("products")
        .select("quantity")
        .eq("id", line.product_id)
        .single();
      if (!prod) continue;
      const next = Number(prod.quantity) - Number(line.quantity);
      if (next < 0) {
        setError(`Stock changed for ${line.product_name} — try again`);
        return;
      }
      const { error: upErr } = await supabase
        .from("products")
        .update({ quantity: next })
        .eq("id", line.product_id)
        .gte("quantity", line.quantity);
      if (upErr) {
        setError(upErr.message);
        return;
      }
    }

    await supabase
      .from("store_orders")
      .update({
        status: "approved",
        approved_at: new Date().toISOString(),
        approved_by: userId,
        receipt_sale_id: sale.id,
      })
      .eq("id", orderId);

    setMsg("Approved · receipt ready");
    await loadOrders();
    await refresh();
  }

  if (!active || active.role !== "owner") {
    return (
      <main className="min-h-screen flex items-center justify-center text-sm">Owner only</main>
    );
  }

  const body = (
    <div className="space-y-4 page-shell">
      <form onSubmit={saveSetup} className="card-lift p-4 space-y-3">
        <p className="text-sm font-semibold text-navy">Online store setup</p>
        <label className="flex items-center gap-2 text-sm cursor-pointer">
          <input
            type="checkbox"
            checked={storeEnabled}
            onChange={(e) => setStoreEnabled(e.target.checked)}
          />
          Enable customer store
        </label>
        <div>
          <label className="text-xs font-semibold text-gray-600">Store link name</label>
          <input
            value={storeSlug}
            onChange={(e) => setStoreSlug(e.target.value)}
            placeholder="my-shop-name"
            className="mt-1 w-full rounded-xl border px-3 py-2 text-sm"
          />
        </div>
        <button
          type="submit"
          disabled={savingSetup}
          className="w-full rounded-xl bg-navy text-white text-sm font-semibold py-2.5"
        >
          {savingSetup ? "…" : "Save store setup"}
        </button>
      </form>

      {storeEnabled && storeSlug && storeUrl && (
        <div className="card-lift p-4 space-y-2 border border-teal-200 bg-teal-50/50">
          <p className="text-[10px] font-semibold uppercase text-teal-700">Live store URL</p>
          <p className="text-sm font-medium text-navy break-all">{storeUrl}</p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={copyLiveUrl}
              className="rounded-xl bg-navy text-white text-xs font-semibold px-3 py-2"
            >
              {copied ? "Copied" : "Copy link"}
            </button>
            <a
              href={storeUrl}
              target="_blank"
              rel="noreferrer"
              className="rounded-xl border border-navy text-navy text-xs font-semibold px-3 py-2"
            >
              Preview
            </a>
            <a
              href={`https://wa.me/?text=${encodeURIComponent(`Shop with us: ${storeUrl}`)}`}
              target="_blank"
              rel="noreferrer"
              className="rounded-xl border border-navy text-navy text-xs font-semibold px-3 py-2"
            >
              WhatsApp
            </a>
          </div>
        </div>
      )}

      {error && <p className="text-sm text-red-600">{error}</p>}
      {msg && <p className="text-sm text-emerald-700">{msg}</p>}

      <div>
        <p className="text-sm font-semibold text-navy mb-2">Store orders</p>
        <div className="space-y-3">
          {orders.map((o) => (
            <div key={o.id} className="card-lift p-4 space-y-2">
              <div className="flex justify-between">
                <p className="text-sm font-semibold text-navy">{o.customer_name}</p>
                <p className="text-sm font-bold">₦{Number(o.total).toLocaleString()}</p>
              </div>
              <p className="text-[11px] text-gray-500">
                {new Date(o.created_at).toLocaleString()} · {o.status}
              </p>
              {o.customer_phone && <p className="text-xs text-gray-500">{o.customer_phone}</p>}
              {o.status === "pending" && (
                <button
                  type="button"
                  onClick={() => approve(o.id)}
                  className="w-full rounded-xl bg-navy text-white text-sm font-semibold py-2"
                >
                  Approve · create receipt
                </button>
              )}
              {o.receipt_sale_id && (
                <Link
                  href={`/receipt/${o.receipt_sale_id}`}
                  className="block text-center text-sm text-navy underline"
                >
                  Open receipt / WhatsApp
                </Link>
              )}
            </div>
          ))}
          {orders.length === 0 && (
            <p className="text-sm text-gray-500">No store orders yet</p>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <OperatorGate>
      <div className="hidden md:flex min-h-screen desk-canvas">
        <DeskSidebar shopName={shopName} role="owner" />
        <div className="flex-1">
          <header className="h-14 bg-white/80 border-b flex items-center justify-between px-8">
            <div className="flex items-center gap-3">
              <BackButton />
              <h1 className="text-sm font-semibold text-navy">Store orders</h1>
            </div>
            <ShopSwitcher />
          </header>
          <div className="p-8 max-w-lg">{body}</div>
        </div>
      </div>
      <main className="md:hidden min-h-screen app-mesh p-4 pb-24">
        <div className="flex items-center gap-2 mb-4">
          <BackButton />
          <BrandMark size="sm" />
          <h1 className="font-semibold text-navy">Store</h1>
        </div>
        {body}
      </main>
    </OperatorGate>
  );
}
