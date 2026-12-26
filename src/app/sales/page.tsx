"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { BrandMark } from "@/components/BrandMark";
import { BottomNav } from "@/components/BottomNav";
import { BackButton } from "@/components/BackButton";
import { DeskSidebar } from "@/components/DeskSidebar";
import { ShopSwitcher } from "@/components/ShopSwitcher";
import { useShop } from "@/lib/shop-context";

type Product = {
  id: string;
  name: string;
  unit: string | null;
  quantity: number;
  unit_price: number | null;
  locked: boolean;
};

type CartLine = {
  productId: string;
  name: string;
  unit: string;
  unitPrice: number;
  qty: number;
  maxQty: number;
};

type SaleRow = {
  id: string;
  total: number;
  note: string | null;
  created_at: string;
  cash_amount?: number;
  transfer_amount?: number;
  balance_due?: number;
  customer_name?: string | null;
};

export default function SalesPage() {
  const { active, tick, userId, refresh } = useShop();
  const shopId = active?.shop_id ?? null;
  const shopName = active?.shop.name ?? "Shop";
  const role = active?.role ?? "staff";
  const canSell = role === "owner" || active?.permissions.sell !== false;
  const canCredit = role === "owner" || !!active?.permissions.credit;

  const [products, setProducts] = useState<Product[]>([]);
  const [sales, setSales] = useState<SaleRow[]>([]);
  const [cart, setCart] = useState<CartLine[]>([]);
  const [search, setSearch] = useState("");
  const [customer, setCustomer] = useState("");
  const [cashPay, setCashPay] = useState("");
  const [transferPay, setTransferPay] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const [mode, setMode] = useState<"new" | "list">("new");
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(t);
  }, []);

  async function load() {
    if (!shopId) return;
    setLoading(true);
    const supabase = createClient();
    const { data: prods } = await supabase
      .from("products")
      .select("id, name, unit, quantity, unit_price, locked")
      .eq("shop_id", shopId)
      .order("name");
    setProducts((prods as Product[]) ?? []);

    const { data: saleRows } = await supabase
      .from("sales")
      .select("id, total, note, created_at, cash_amount, transfer_amount, balance_due, customer_name")
      .eq("shop_id", shopId)
      .order("created_at", { ascending: false })
      .limit(40);
    setSales((saleRows as SaleRow[]) ?? []);
    setLoading(false);
  }

  useEffect(() => {
    if (!active || !canSell) return;
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shopId, tick]);

  const sellable = useMemo(
    () =>
      products.filter(
        (p) => !p.locked && Number(p.quantity) > 0 && Number(p.unit_price ?? 0) > 0
      ),
    [products]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return sellable;
    return sellable.filter((p) => p.name.toLowerCase().includes(q));
  }, [sellable, search]);

  const total = useMemo(
    () => cart.reduce((s, l) => s + l.qty * l.unitPrice, 0),
    [cart]
  );

  const cashN = Number(cashPay) || 0;
  const transferN = Number(transferPay) || 0;
  const paidNow = cashN + transferN;
  const creditN = Math.max(0, Math.round((total - paidNow) * 100) / 100);

  function addToCart(p: Product) {
    if (p.locked) {
      setError("Locked by owner — cannot sell.");
      return;
    }
    const max = Number(p.quantity);
    if (max <= 0) {
      setError("Finished — no quantity left.");
      return;
    }
    const price = Number(p.unit_price ?? 0);
    setError(null);
    setOk(null);
    setCart((prev) => {
      const existing = prev.find((l) => l.productId === p.id);
      if (existing) {
        if (existing.qty >= max) {
          setError(`Only ${max} left.`);
          return prev;
        }
        return prev.map((l) =>
          l.productId === p.id ? { ...l, qty: l.qty + 1, maxQty: max } : l
        );
      }
      return [
        ...prev,
        {
          productId: p.id,
          name: p.name,
          unit: p.unit || "pcs",
          unitPrice: price,
          qty: 1,
          maxQty: max,
        },
      ];
    });
  }

  function setLineQty(productId: string, qty: number) {
    setCart((prev) =>
      prev
        .map((l) => {
          if (l.productId !== productId) return l;
          return { ...l, qty: Math.max(0, Math.min(l.maxQty, qty)) };
        })
        .filter((l) => l.qty > 0)
    );
  }

  function fillPaidFull(as: "cash" | "transfer") {
    if (as === "cash") {
      setCashPay(String(total));
      setTransferPay("0");
    } else {
      setTransferPay(String(total));
      setCashPay("0");
    }
  }

  async function completeSale() {
    if (!shopId || cart.length === 0) return;

    for (const line of cart) {
      const prod = products.find((p) => p.id === line.productId);
      if (!prod || Number(prod.quantity) < line.qty || prod.locked) {
        setError(`Cannot complete: "${line.name}" finished or locked.`);
        return;
      }
    }

    if (paidNow - total > 0.01) {
      setError("Cash + transfer cannot exceed sale total.");
      return;
    }

    if (creditN > 0.01) {
      if (!canCredit) {
        setError("Credit not allowed for your account. Pay full cash/transfer.");
        return;
      }
      if (!customer.trim()) {
        setError("Customer name required when part is on credit (debt).");
        return;
      }
    }

    setSaving(true);
    setError(null);
    setOk(null);

    const supabase = createClient();

    // Ensure customer row if credit
    let customerId: string | null = null;
    if (customer.trim()) {
      const { data: existing } = await supabase
        .from("customers")
        .select("id")
        .eq("shop_id", shopId)
        .ilike("name", customer.trim())
        .limit(1)
        .maybeSingle();
      if (existing) customerId = existing.id;
      else {
        const { data: created } = await supabase
          .from("customers")
          .insert({ shop_id: shopId, name: customer.trim() })
          .select("id")
          .single();
        customerId = created?.id ?? null;
      }
    }

    const noteParts = [
      customer.trim() ? `Customer: ${customer.trim()}` : null,
      `Cash ₦${cashN.toLocaleString()}`,
      `Transfer ₦${transferN.toLocaleString()}`,
      creditN > 0 ? `Credit ₦${creditN.toLocaleString()}` : null,
    ].filter(Boolean);

    const { data: sale, error: saleErr } = await supabase
      .from("sales")
      .insert({
        shop_id: shopId,
        created_by: userId,
        total,
        note: noteParts.join(" · "),
        customer_name: customer.trim() || null,
        customer_id: customerId,
        cash_amount: cashN,
        transfer_amount: transferN,
        amount_paid: paidNow,
        balance_due: creditN,
        payment_method:
          creditN > 0 && paidNow > 0
            ? "mixed"
            : creditN > 0
              ? "credit"
              : cashN > 0 && transferN > 0
                ? "mixed"
                : cashN > 0
                  ? "cash"
                  : "transfer",
      })
      .select("id")
      .single();

    if (saleErr || !sale) {
      setSaving(false);
      setError(
        saleErr?.message?.includes("cash_amount")
          ? "Run migrate_v5_payment_split.sql in Supabase, then try again."
          : saleErr?.message ?? "Could not save sale"
      );
      return;
    }

    const items = cart.map((l) => ({
      sale_id: sale.id,
      product_id: l.productId,
      product_name: l.name,
      quantity: l.qty,
      unit_price: l.unitPrice,
      line_total: l.qty * l.unitPrice,
    }));

    const { error: itemsErr } = await supabase.from("sale_items").insert(items);
    if (itemsErr) {
      setSaving(false);
      setError(itemsErr.message);
      return;
    }

    for (const line of cart) {
      const prod = products.find((p) => p.id === line.productId);
      if (!prod) continue;
      const nextQty = Math.max(0, Number(prod.quantity) - line.qty);
      await supabase
        .from("products")
        .update({ quantity: nextQty, updated_at: new Date().toISOString() })
        .eq("id", line.productId);
      await supabase.from("stock_movements").insert({
        shop_id: shopId,
        product_id: line.productId,
        kind: "sale",
        quantity_delta: -line.qty,
        quantity_after: nextQty,
        reason: "Sale",
        created_by: userId,
      });
    }

    setCart([]);
    setCashPay("");
    setTransferPay("");
    setOk(
      `Sale ₦${total.toLocaleString()} · Cash ₦${cashN.toLocaleString()} · Transfer ₦${transferN.toLocaleString()}${creditN > 0 ? ` · Credit ₦${creditN.toLocaleString()}` : ""}`
    );
    setSaving(false);
    setNow(new Date());
    await load();
    await refresh();
  }

  function newSale() {
    setCart([]);
    setCustomer("");
    setCashPay("");
    setTransferPay("");
    setOk(null);
    setError(null);
    setSearch("");
    setMode("new");
  }

  if (!active) {
    return (
      <main className="min-h-screen flex items-center justify-center text-sm text-gray-500">
        Loading…
      </main>
    );
  }

  if (!canSell) {
    return (
      <main className="min-h-screen flex items-center justify-center px-4">
        <p className="text-sm text-navy">No sell access for your role.</p>
      </main>
    );
  }

  const dateLabel = now.toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
  const timeLabel = now.toLocaleTimeString(undefined, {
    hour: "2-digit",
    minute: "2-digit",
  });

  const payBlock = (
    <div className="rounded-2xl bg-white border border-gray-100 p-4 space-y-3 shadow-sm">
      <p className="text-xs font-semibold text-gray-500">Pay how? (can use all three)</p>
      <label className="block text-xs font-semibold text-gray-600">Customer name</label>
      <input
        value={customer}
        onChange={(e) => setCustomer(e.target.value)}
        placeholder={creditN > 0 ? "Required for credit" : "Walk-in if empty"}
        className="w-full rounded-xl border border-gray-200 px-3 py-2.5 text-sm"
      />
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="text-[11px] font-semibold text-gray-500">Cash ₦</label>
          <input
            value={cashPay}
            onChange={(e) => setCashPay(e.target.value)}
            inputMode="decimal"
            placeholder="0"
            className="w-full rounded-xl border border-gray-200 px-3 py-2.5 text-sm"
          />
          <button type="button" onClick={() => fillPaidFull("cash")} className="text-[10px] text-navy font-semibold mt-1">
            Full cash
          </button>
        </div>
        <div>
          <label className="text-[11px] font-semibold text-gray-500">Transfer ₦</label>
          <input
            value={transferPay}
            onChange={(e) => setTransferPay(e.target.value)}
            inputMode="decimal"
            placeholder="0"
            className="w-full rounded-xl border border-gray-200 px-3 py-2.5 text-sm"
          />
          <button type="button" onClick={() => fillPaidFull("transfer")} className="text-[10px] text-navy font-semibold mt-1">
            Full transfer
          </button>
        </div>
      </div>
      <div className="rounded-xl bg-gray-50 px-3 py-2 text-xs space-y-1">
        <div className="flex justify-between"><span>Paid now</span><span className="font-semibold">₦{paidNow.toLocaleString()}</span></div>
        <div className="flex justify-between"><span>Credit (debt)</span><span className={`font-semibold ${creditN > 0 ? "text-amber-700" : ""}`}>₦{creditN.toLocaleString()}</span></div>
        <div className="flex justify-between text-navy font-bold"><span>Sale total</span><span>₦{total.toLocaleString()}</span></div>
      </div>
      <button
        type="button"
        disabled={saving || cart.length === 0}
        onClick={completeSale}
        className="w-full rounded-xl bg-navy text-white font-semibold py-3.5 text-sm disabled:opacity-50"
      >
        {saving ? "Saving…" : "Complete sale"}
      </button>
    </div>
  );

  const receipt = (
    <div className="rounded-xl border border-dashed border-gray-300 bg-[#FFFEF9] overflow-hidden">
      <div className="px-4 pt-4 pb-3 text-center border-b border-dashed border-gray-300">
        <p className="text-[10px] text-gray-400 tracking-widest uppercase">ShopBrain Receipt</p>
        <p className="text-sm font-bold text-navy mt-1">{shopName}</p>
        <p className="text-[11px] text-gray-500 mt-1">{dateLabel} · {timeLabel}</p>
        <p className="text-[11px] text-gray-500">Customer: {customer.trim() || "Walk-in"}</p>
      </div>
      <div className="px-4 py-2 min-h-[72px]">
        {cart.length === 0 && (
          <p className="text-xs text-gray-400 text-center py-6">Add items — receipt fills here</p>
        )}
        {cart.map((l) => (
          <div key={l.productId} className="py-2 border-b border-dotted border-gray-200 last:border-0">
            <div className="flex justify-between gap-2">
              <p className="text-xs font-semibold text-navy truncate flex-1">{l.name}</p>
              <button type="button" onClick={() => setCart((c) => c.filter((x) => x.productId !== l.productId))} className="text-[10px] text-red-500">✕</button>
            </div>
            <div className="flex items-center justify-between mt-1">
              <div className="flex items-center gap-1">
                <button type="button" onClick={() => setLineQty(l.productId, l.qty - 1)} className="h-7 w-7 rounded border text-sm">−</button>
                <span className="text-xs w-8 text-center">{l.qty}</span>
                <button type="button" onClick={() => setLineQty(l.productId, l.qty + 1)} className="h-7 w-7 rounded border text-sm">+</button>
              </div>
              <span className="text-xs font-bold">₦{(l.qty * l.unitPrice).toLocaleString()}</span>
            </div>
          </div>
        ))}
      </div>
      <div className="px-4 py-3 border-t border-dashed border-gray-300 flex justify-between">
        <span className="text-xs font-semibold text-gray-600">TOTAL</span>
        <span className="text-lg font-bold text-navy">₦{total.toLocaleString()}</span>
      </div>
    </div>
  );

  const searchBlock = (
    <div className="space-y-2">
      <input
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Search goods…"
        className="w-full rounded-xl border border-gray-200 bg-white px-3.5 py-3 text-sm"
      />
      <ul className="space-y-1.5 max-h-56 overflow-y-auto">
        {filtered.map((p) => (
          <li key={p.id}>
            <button
              type="button"
              onClick={() => addToCart(p)}
              className="w-full text-left rounded-xl border border-gray-100 bg-white px-3 py-2.5 flex justify-between"
            >
              <span>
                <span className="block text-sm font-medium text-navy">{p.name}</span>
                <span className="text-[11px] text-gray-500">{Number(p.quantity)} left</span>
              </span>
              <span className="text-sm font-semibold">₦{Number(p.unit_price ?? 0).toLocaleString()}</span>
            </button>
          </li>
        ))}
      </ul>
      {!loading && sellable.length === 0 && (
        <p className="text-sm text-gray-500">
          No sellable stock. <Link href="/products" className="underline text-navy">Restock</Link>
        </p>
      )}
    </div>
  );

  return (
    <>
      <main className="md:hidden min-h-screen app-mesh pb-28">
        <header className="sticky top-0 z-10 bg-navy text-white px-4 py-3">
          <div className="max-w-lg mx-auto">
            <div className="flex justify-between items-center">
              <BackButton light />
              <ShopSwitcher light />
            </div>
            <div className="flex items-center gap-2 mt-2">
              <BrandMark size="sm" />
              <div>
                <p className="text-[10px] text-gold font-semibold">🧾 SALES</p>
                <h1 className="font-semibold text-sm">{shopName}</h1>
              </div>
            </div>
          </div>
        </header>
        <div className="max-w-lg mx-auto px-4 pt-4 space-y-4">
          <div className="flex gap-2">
            <button type="button" onClick={() => setMode("new")} className={`flex-1 rounded-xl py-2 text-sm font-semibold ${mode === "new" ? "bg-navy text-white" : "bg-white border"}`}>New sale</button>
            <button type="button" onClick={() => setMode("list")} className={`flex-1 rounded-xl py-2 text-sm font-semibold ${mode === "list" ? "bg-navy text-white" : "bg-white border"}`}>History</button>
          </div>
          {error && <p className="text-sm text-red-600 bg-red-50 rounded-xl px-3 py-2">{error}</p>}
          {ok && (
            <div className="space-y-2">
              <p className="text-sm text-emerald-800 bg-emerald-50 rounded-xl px-3 py-2">{ok}</p>
              <button type="button" onClick={newSale} className="w-full rounded-xl border border-navy text-navy text-sm font-semibold py-2.5">Start new sale</button>
            </div>
          )}
          {mode === "new" && (
            <>
              <section className="rounded-2xl bg-white p-4 shadow-sm">
                <p className="text-xs font-semibold text-gray-500 mb-2">Find goods</p>
                {searchBlock}
              </section>
              {receipt}
              {payBlock}
            </>
          )}
          {mode === "list" && (
            <ul className="space-y-2">
              {sales.map((s) => (
                <li key={s.id} className="rounded-2xl bg-white px-4 py-3 shadow-sm">
                  <div className="flex justify-between">
                    <p className="text-sm font-semibold text-navy">₦{Number(s.total).toLocaleString()}</p>
                    {Number(s.balance_due || 0) > 0 && (
                      <span className="text-[11px] text-amber-700 font-semibold">Credit ₦{Number(s.balance_due).toLocaleString()}</span>
                    )}
                  </div>
                  <p className="text-[11px] text-gray-500">{new Date(s.created_at).toLocaleString()}</p>
                  {s.customer_name && <p className="text-[11px] text-gray-600">{s.customer_name}</p>}
                  <p className="text-[11px] text-gray-500 mt-0.5">
                    Cash ₦{Number(s.cash_amount || 0).toLocaleString()} · Transfer ₦{Number(s.transfer_amount || 0).toLocaleString()}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
        <BottomNav role={role} />
      </main>

      <div className="hidden md:flex min-h-screen bg-[#E8ECF2]">
        <DeskSidebar shopName={shopName} role={role} />
        <div className="flex-1 flex flex-col min-w-0">
          <header className="h-14 bg-white border-b flex items-center justify-between px-8">
            <div className="flex items-center gap-4">
              <BackButton />
              <div>
                <h1 className="text-sm font-semibold text-navy">🧾 Sales</h1>
                <p className="text-xs text-gray-500">Cash + transfer + credit on one bill</p>
              </div>
            </div>
            <ShopSwitcher />
          </header>
          <div className="flex-1 overflow-auto p-8">
            {mode === "list" ? (
              <ul className="max-w-xl space-y-2">
                {sales.map((s) => (
                  <li key={s.id} className="rounded-xl bg-white px-4 py-3 border">
                    <p className="font-semibold text-navy">₦{Number(s.total).toLocaleString()}</p>
                    <p className="text-xs text-gray-500">{new Date(s.created_at).toLocaleString()}</p>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="grid grid-cols-12 gap-6">
                <section className="col-span-5 bg-white rounded-2xl border p-4">{searchBlock}</section>
                <section className="col-span-4 space-y-4">{receipt}</section>
                <section className="col-span-3">{payBlock}</section>
              </div>
            )}
            {error && <p className="text-sm text-red-600 mt-4">{error}</p>}
            {ok && <p className="text-sm text-emerald-700 mt-4">{ok}</p>}
          </div>
        </div>
      </div>
    </>
  );
}
