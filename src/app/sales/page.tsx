"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { BrandMark } from "@/components/BrandMark";
import { BottomNav } from "@/components/BottomNav";
import { BackButton } from "@/components/BackButton";
import { DeskSidebar } from "@/components/DeskSidebar";
import { ShopSwitcher } from "@/components/ShopSwitcher";
import { useShop } from "@/lib/shop-context";
import { buildReceiptNumber } from "@/lib/receipt";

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
  receipt_number?: string | null;
  voided?: boolean;
};

export default function SalesPage() {
  const router = useRouter();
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
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const [lastSaleId, setLastSaleId] = useState<string | null>(null);
  const [mode, setMode] = useState<"new" | "list">("new");
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(t);
  }, []);

  async function load() {
    if (!shopId) return;
    const supabase = createClient();
    const { data: prods } = await supabase
      .from("products")
      .select("id, name, unit, quantity, unit_price, locked")
      .eq("shop_id", shopId)
      .order("name");
    setProducts((prods as Product[]) ?? []);

    const { data: saleRows } = await supabase
      .from("sales")
      .select(
        "id, total, note, created_at, cash_amount, transfer_amount, balance_due, customer_name, receipt_number, voided"
      )
      .eq("shop_id", shopId)
      .order("created_at", { ascending: false })
      .limit(40);
    setSales((saleRows as SaleRow[]) ?? []);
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
    const max = Number(p.quantity);
    if (p.locked || max <= 0) {
      setError(p.locked ? "Locked" : "Finished");
      return;
    }
    const price = Number(p.unit_price ?? 0);
    setError(null);
    setOk(null);
    setCart((prev) => {
      const existing = prev.find((l) => l.productId === p.id);
      if (existing) {
        if (existing.qty >= max) return prev;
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
        .map((l) =>
          l.productId === productId
            ? { ...l, qty: Math.max(0, Math.min(l.maxQty, qty)) }
            : l
        )
        .filter((l) => l.qty > 0)
    );
  }

  async function completeSale() {
    if (!shopId || cart.length === 0) return;
    for (const line of cart) {
      const prod = products.find((p) => p.id === line.productId);
      if (!prod || Number(prod.quantity) < line.qty || prod.locked) {
        setError(`Cannot complete: "${line.name}"`);
        return;
      }
    }
    if (paidNow - total > 0.01) {
      setError("Cash + transfer cannot exceed total.");
      return;
    }
    if (creditN > 0.01) {
      if (!canCredit) {
        setError("Credit not allowed for your role.");
        return;
      }
      if (!customer.trim()) {
        setError("Customer name required for credit.");
        return;
      }
    }

    setSaving(true);
    setError(null);
    setOk(null);
    const supabase = createClient();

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

    const receipt_number = buildReceiptNumber(shopName);

    const { data: sale, error: saleErr } = await supabase
      .from("sales")
      .insert({
        shop_id: shopId,
        created_by: userId,
        total,
        note: [
          customer.trim() ? `Customer: ${customer.trim()}` : null,
          `Cash ₦${cashN.toLocaleString()}`,
          `Transfer ₦${transferN.toLocaleString()}`,
          creditN > 0 ? `Credit ₦${creditN.toLocaleString()}` : null,
        ]
          .filter(Boolean)
          .join(" · "),
        customer_name: customer.trim() || null,
        customer_id: customerId,
        cash_amount: cashN,
        transfer_amount: transferN,
        amount_paid: paidNow,
        balance_due: creditN,
        receipt_number,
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
        saleErr?.message?.includes("receipt_number")
          ? "Run migrate_v6_receipts.sql in Supabase SQL Editor."
          : saleErr?.message ?? "Could not save sale"
      );
      return;
    }

    await supabase.from("sale_items").insert(
      cart.map((l) => ({
        sale_id: sale.id,
        product_id: l.productId,
        product_name: l.name,
        quantity: l.qty,
        unit_price: l.unitPrice,
        line_total: l.qty * l.unitPrice,
      }))
    );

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
    setLastSaleId(sale.id);
    setOk(`Receipt ${receipt_number} · ₦${total.toLocaleString()}`);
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
    setLastSaleId(null);
    setError(null);
    setSearch("");
    setMode("new");
  }

  if (!active) {
    return (
      <main className="min-h-screen app-mesh flex items-center justify-center text-sm text-gray-500 page-shell">
        Opening sales…
      </main>
    );
  }

  if (!canSell) {
    return (
      <main className="min-h-screen flex items-center justify-center px-4">
        <p className="text-sm text-navy">No sell access.</p>
      </main>
    );
  }

  const payBlock = (
    <div className="card-lift p-4 space-y-3">
      <p className="text-xs font-semibold text-gray-500">Pay how? (cash + transfer + credit)</p>
      <input
        value={customer}
        onChange={(e) => setCustomer(e.target.value)}
        placeholder={creditN > 0 ? "Customer name required" : "Customer (optional)"}
        className="w-full rounded-xl border px-3 py-2.5 text-sm"
      />
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="text-[11px] font-semibold text-gray-500">Cash ₦</label>
          <input value={cashPay} onChange={(e) => setCashPay(e.target.value)} className="w-full rounded-xl border px-3 py-2.5 text-sm" />
          <button type="button" className="text-[10px] text-navy font-semibold" onClick={() => { setCashPay(String(total)); setTransferPay("0"); }}>Full cash</button>
        </div>
        <div>
          <label className="text-[11px] font-semibold text-gray-500">Transfer ₦</label>
          <input value={transferPay} onChange={(e) => setTransferPay(e.target.value)} className="w-full rounded-xl border px-3 py-2.5 text-sm" />
          <button type="button" className="text-[10px] text-navy font-semibold" onClick={() => { setTransferPay(String(total)); setCashPay("0"); }}>Full transfer</button>
        </div>
      </div>
      <div className="rounded-xl bg-gray-50 px-3 py-2 text-xs space-y-1">
        <div className="flex justify-between"><span>Paid now</span><span>₦{paidNow.toLocaleString()}</span></div>
        <div className="flex justify-between"><span>Credit</span><span className={creditN > 0 ? "text-amber-700 font-semibold" : ""}>₦{creditN.toLocaleString()}</span></div>
        <div className="flex justify-between font-bold text-navy"><span>Total</span><span>₦{total.toLocaleString()}</span></div>
      </div>
      <button type="button" disabled={saving || cart.length === 0} onClick={completeSale} className="w-full rounded-xl bg-navy text-white font-semibold py-3.5 text-sm disabled:opacity-50">
        {saving ? "Saving…" : "Complete sale"}
      </button>
    </div>
  );

  return (
    <>
      <main className="md:hidden min-h-screen app-mesh pb-28 page-shell">
        <header className="sticky top-0 z-10 bg-navy text-white px-4 py-3">
          <div className="max-w-lg mx-auto">
            <div className="flex justify-between"><BackButton light /><ShopSwitcher light /></div>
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
            <button type="button" onClick={() => setMode("new")} className={`flex-1 rounded-xl py-2 text-sm font-semibold ${mode === "new" ? "bg-navy text-white" : "bg-white/90 border"}`}>New</button>
            <button type="button" onClick={() => setMode("list")} className={`flex-1 rounded-xl py-2 text-sm font-semibold ${mode === "list" ? "bg-navy text-white" : "bg-white/90 border"}`}>Receipts</button>
          </div>
          {error && <p className="text-sm text-red-600 bg-red-50 rounded-xl px-3 py-2">{error}</p>}
          {ok && (
            <div className="space-y-2 card-lift p-3">
              <p className="text-sm text-emerald-800">{ok}</p>
              {lastSaleId && (
                <Link href={`/receipt/${lastSaleId}`} className="block text-center rounded-xl bg-navy text-white text-sm font-semibold py-2.5">
                  Open receipt · Print / WhatsApp
                </Link>
              )}
              <button type="button" onClick={newSale} className="w-full rounded-xl border text-sm font-semibold py-2">New sale</button>
            </div>
          )}
          {mode === "new" && (
            <>
              <div className="card-lift p-4">
                <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search goods…" className="w-full rounded-xl border px-3 py-3 text-sm mb-2" />
                <ul className="space-y-1.5 max-h-48 overflow-y-auto">
                  {filtered.map((p) => (
                    <li key={p.id}>
                      <button type="button" onClick={() => addToCart(p)} className="w-full text-left rounded-xl border px-3 py-2 flex justify-between text-sm">
                        <span>{p.name} · {Number(p.quantity)} left</span>
                        <span className="font-semibold">₦{Number(p.unit_price ?? 0).toLocaleString()}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="rounded-xl border border-dashed bg-[#FFFEF9] p-4">
                <p className="text-center text-xs text-gray-400">Receipt preview</p>
                <p className="text-center font-bold text-navy text-sm">{shopName}</p>
                {cart.map((l) => (
                  <div key={l.productId} className="flex justify-between text-xs py-1">
                    <span>{l.name} x{l.qty}</span>
                    <span>₦{(l.qty * l.unitPrice).toLocaleString()}</span>
                  </div>
                ))}
                <p className="text-right font-bold mt-2">₦{total.toLocaleString()}</p>
              </div>
              {payBlock}
            </>
          )}
          {mode === "list" && (
            <ul className="space-y-2">
              {sales.map((s) => (
                <li key={s.id}>
                  <Link href={`/receipt/${s.id}`} className="block card-lift px-4 py-3">
                    <div className="flex justify-between">
                      <p className="text-sm font-semibold text-navy">
                        {s.receipt_number || s.id.slice(0, 8)}
                      </p>
                      <p className="text-sm font-bold">₦{Number(s.total).toLocaleString()}</p>
                    </div>
                    <p className="text-[11px] text-gray-500">{new Date(s.created_at).toLocaleString()}</p>
                    {s.voided && <p className="text-[11px] text-red-600 font-semibold">VOID</p>}
                    {Number(s.balance_due || 0) > 0 && !s.voided && (
                      <p className="text-[11px] text-amber-700">Credit ₦{Number(s.balance_due).toLocaleString()}</p>
                    )}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
        <BottomNav role={role} />
      </main>

      <div className="hidden md:flex min-h-screen bg-[#E8ECF2] page-shell">
        <DeskSidebar shopName={shopName} role={role} />
        <div className="flex-1 flex flex-col min-w-0">
          <header className="h-14 bg-white border-b flex items-center justify-between px-8">
            <div className="flex items-center gap-4">
              <BackButton />
              <div>
                <h1 className="text-sm font-semibold text-navy">🧾 Sales</h1>
                <p className="text-xs text-gray-500">Receipts · print · WhatsApp</p>
              </div>
            </div>
            <ShopSwitcher />
          </header>
          <div className="p-8 grid grid-cols-12 gap-6">
            <div className="col-span-5 card-lift p-4">
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search…" className="w-full rounded-xl border px-3 py-2 text-sm mb-2" />
              {filtered.map((p) => (
                <button key={p.id} type="button" onClick={() => addToCart(p)} className="w-full text-left border-b py-2 text-sm flex justify-between">
                  <span>{p.name}</span>
                  <span>₦{Number(p.unit_price ?? 0).toLocaleString()}</span>
                </button>
              ))}
            </div>
            <div className="col-span-4 space-y-3">
              <div className="card-lift p-4">
                {cart.map((l) => (
                  <div key={l.productId} className="flex justify-between text-sm py-1">
                    <span>{l.name} x{l.qty}</span>
                    <button type="button" onClick={() => setLineQty(l.productId, 0)} className="text-red-500 text-xs">✕</button>
                  </div>
                ))}
                <p className="font-bold text-right mt-2">₦{total.toLocaleString()}</p>
              </div>
              {payBlock}
              {lastSaleId && (
                <Link href={`/receipt/${lastSaleId}`} className="block text-center rounded-xl bg-navy text-white py-2 text-sm font-semibold">Open receipt</Link>
              )}
            </div>
            <div className="col-span-3 space-y-2 max-h-[70vh] overflow-y-auto">
              <p className="text-xs font-semibold text-gray-500">Recent receipts</p>
              {sales.map((s) => (
                <Link key={s.id} href={`/receipt/${s.id}`} className="block card-lift px-3 py-2 text-xs">
                  <p className="font-semibold text-navy">{s.receipt_number || "Receipt"}</p>
                  <p>₦{Number(s.total).toLocaleString()}</p>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
