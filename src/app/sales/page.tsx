"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { BrandMark } from "@/components/BrandMark";
import { BottomNav } from "@/components/BottomNav";
import { BackButton } from "@/components/BackButton";
import { DeskSidebar } from "@/components/DeskSidebar";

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
};

export default function SalesPage() {
  const router = useRouter();
  const [shopId, setShopId] = useState<string | null>(null);
  const [shopName, setShopName] = useState("Shop");
  const [role, setRole] = useState("owner");
  const [products, setProducts] = useState<Product[]>([]);
  const [sales, setSales] = useState<SaleRow[]>([]);
  const [cart, setCart] = useState<CartLine[]>([]);
  const [search, setSearch] = useState("");
  const [customer, setCustomer] = useState("");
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

    const { data: prods } = await supabase
      .from("products")
      .select("id, name, unit, quantity, unit_price, locked")
      .eq("shop_id", membership.shop_id)
      .order("name");

    setProducts((prods as Product[]) ?? []);

    const { data: saleRows } = await supabase
      .from("sales")
      .select("id, total, note, created_at")
      .eq("shop_id", membership.shop_id)
      .order("created_at", { ascending: false })
      .limit(30);

    setSales((saleRows as SaleRow[]) ?? []);
    setLoading(false);
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** Only in-stock, unlocked items — finished goods never appear for selling */
  const sellable = useMemo(
    () => products.filter((p) => !p.locked && Number(p.quantity) > 0 && Number(p.unit_price ?? 0) > 0),
    [products]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return sellable;
    return sellable.filter((p) => p.name.toLowerCase().includes(q));
  }, [sellable, search]);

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
    if (price <= 0) {
      setError("Set selling price in Stock first.");
      return;
    }
    setError(null);
    setOk(null);
    setCart((prev) => {
      const existing = prev.find((l) => l.productId === p.id);
      if (existing) {
        if (existing.qty >= max) {
          setError(`Only ${max} ${p.unit || "pcs"} left.`);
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
          const q = Math.max(0, Math.min(l.maxQty, qty));
          return { ...l, qty: q };
        })
        .filter((l) => l.qty > 0)
    );
  }

  function removeLine(productId: string) {
    setCart((prev) => prev.filter((l) => l.productId !== productId));
  }

  const total = useMemo(
    () => cart.reduce((s, l) => s + l.qty * l.unitPrice, 0),
    [cart]
  );

  async function completeSale() {
    if (!shopId || cart.length === 0) return;

    // Re-check stock before commit
    for (const line of cart) {
      const prod = products.find((p) => p.id === line.productId);
      if (!prod || Number(prod.quantity) < line.qty || prod.locked) {
        setError(`Cannot complete: "${line.name}" is finished or locked. Remove it and try again.`);
        return;
      }
    }

    setSaving(true);
    setError(null);
    setOk(null);

    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    const noteParts = [];
    if (customer.trim()) noteParts.push(`Customer: ${customer.trim()}`);
    const note = noteParts.length ? noteParts.join(" · ") : null;

    const { data: sale, error: saleErr } = await supabase
      .from("sales")
      .insert({
        shop_id: shopId,
        created_by: user?.id ?? null,
        total,
        note,
      })
      .select("id")
      .single();

    if (saleErr || !sale) {
      setSaving(false);
      setError(saleErr?.message ?? "Could not save sale");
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
    }

    const savedTotal = total;
    setCart([]);
    setCustomer((c) => c); // keep name for next lines if same customer
    setOk(`Sale recorded · ₦${savedTotal.toLocaleString()}`);
    setSaving(false);
    setNow(new Date());
    await load();
  }

  function newSale() {
    setCart([]);
    setCustomer("");
    setOk(null);
    setError(null);
    setSearch("");
    setMode("new");
    setNow(new Date());
  }

  const dateLabel = now.toLocaleDateString(undefined, {
    weekday: "short",
    year: "numeric",
    month: "short",
    day: "numeric",
  });
  const timeLabel = now.toLocaleTimeString(undefined, {
    hour: "2-digit",
    minute: "2-digit",
  });

  const receipt = (
    <div className="rounded-xl border border-dashed border-gray-300 bg-[#FFFEF9] shadow-inner overflow-hidden font-mono">
      <div className="px-4 pt-4 pb-3 text-center border-b border-dashed border-gray-300">
        <p className="text-[10px] text-gray-400 tracking-widest uppercase">ShopBrain Receipt</p>
        <p className="text-sm font-bold text-navy mt-1 font-sans">{shopName}</p>
        <p className="text-[11px] text-gray-500 mt-1">
          {dateLabel} · {timeLabel}
        </p>
        <p className="text-[11px] text-gray-500 mt-0.5">
          Customer: {customer.trim() || "Walk-in"}
        </p>
      </div>

      <div className="px-4 py-2 min-h-[80px]">
        {cart.length === 0 && (
          <p className="text-xs text-gray-400 text-center py-6 font-sans">
            Add items — receipt fills here
          </p>
        )}
        {cart.map((l) => (
          <div key={l.productId} className="py-2 border-b border-dotted border-gray-200 last:border-0">
            <div className="flex justify-between gap-2 font-sans">
              <p className="text-xs font-semibold text-navy truncate flex-1">{l.name}</p>
              <button
                type="button"
                onClick={() => removeLine(l.productId)}
                className="text-[10px] text-red-500 shrink-0"
              >
                ✕
              </button>
            </div>
            <div className="flex items-center justify-between mt-1 gap-2 font-sans">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setLineQty(l.productId, l.qty - 1)}
                  className="h-7 w-7 rounded border border-gray-200 text-sm"
                >
                  −
                </button>
                <input
                  type="number"
                  min={1}
                  max={l.maxQty}
                  value={l.qty}
                  onChange={(e) => setLineQty(l.productId, Number(e.target.value))}
                  className="w-12 text-center text-xs border border-gray-200 rounded py-1"
                />
                <button
                  type="button"
                  onClick={() => setLineQty(l.productId, l.qty + 1)}
                  className="h-7 w-7 rounded border border-gray-200 text-sm"
                >
                  +
                </button>
                <span className="text-[10px] text-gray-400 ml-1">
                  × ₦{l.unitPrice.toLocaleString()}/{l.unit}
                </span>
              </div>
              <span className="text-xs font-bold text-navy">
                ₦{(l.qty * l.unitPrice).toLocaleString()}
              </span>
            </div>
          </div>
        ))}
      </div>

      <div className="px-4 py-3 border-t border-dashed border-gray-300 bg-white/80">
        <div className="flex justify-between items-center font-sans">
          <span className="text-xs font-semibold text-gray-600">TOTAL</span>
          <span className="text-lg font-bold text-navy">₦{total.toLocaleString()}</span>
        </div>
      </div>
    </div>
  );

  const searchBlock = (
    <div className="space-y-2">
      <input
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Search goods… (type name)"
        className="w-full rounded-xl border border-gray-200 bg-white px-3.5 py-3 text-sm outline-none focus:border-gold"
        autoComplete="off"
      />
      {loading && <p className="text-sm text-gray-500">Loading stock…</p>}
      {!loading && sellable.length === 0 && (
        <p className="text-sm text-gray-500">
          No sellable stock (finished items are hidden).{" "}
          <Link href="/products" className="text-navy font-semibold underline">
            Restock
          </Link>
        </p>
      )}
      {!loading && sellable.length > 0 && filtered.length === 0 && (
        <p className="text-sm text-gray-500">No match for “{search}”.</p>
      )}
      <ul className="space-y-1.5 max-h-56 md:max-h-80 overflow-y-auto">
        {filtered.map((p) => (
          <li key={p.id}>
            <button
              type="button"
              onClick={() => addToCart(p)}
              className="w-full text-left rounded-xl border border-gray-100 bg-white px-3 py-2.5 flex justify-between gap-2 hover:border-gold/50"
            >
              <span className="min-w-0">
                <span className="block text-sm font-medium text-navy truncate">{p.name}</span>
                <span className="text-[11px] text-gray-500">
                  {Number(p.quantity)} {p.unit || "pcs"} left
                </span>
              </span>
              <span className="text-sm font-semibold text-navy shrink-0">
                ₦{Number(p.unit_price ?? 0).toLocaleString()}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );

  return (
    <>
      {/* Mobile */}
      <main className="md:hidden min-h-screen app-mesh pb-28">
        <header className="sticky top-0 z-10 bg-navy text-white px-4 py-3 shadow-md">
          <div className="max-w-lg mx-auto">
            <BackButton light label="Back" />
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
            <Tab active={mode === "new"} onClick={() => setMode("new")}>
              New sale
            </Tab>
            <Tab active={mode === "list"} onClick={() => setMode("list")}>
              History
            </Tab>
          </div>

          {error && <Banner tone="err">{error}</Banner>}
          {ok && (
            <div className="space-y-2">
              <Banner tone="ok">{ok}</Banner>
              <button
                type="button"
                onClick={newSale}
                className="w-full rounded-xl border border-navy text-navy text-sm font-semibold py-2.5"
              >
                Start new sale
              </button>
            </div>
          )}

          {mode === "new" && (
            <>
              <section className="rounded-2xl bg-white/90 border border-white p-4 shadow-sm">
                <p className="text-xs font-semibold text-gray-500 mb-2">Find goods</p>
                {searchBlock}
              </section>

              {receipt}

              <div className="rounded-2xl bg-white/90 border border-white p-4 shadow-sm space-y-3">
                <label className="block text-xs font-semibold text-gray-600">
                  Customer name <span className="font-normal text-gray-400">(optional)</span>
                </label>
                <input
                  value={customer}
                  onChange={(e) => setCustomer(e.target.value)}
                  placeholder="Walk-in if empty"
                  className="w-full rounded-xl border border-gray-200 px-3 py-2.5 text-sm"
                />
                <button
                  type="button"
                  disabled={saving || cart.length === 0}
                  onClick={completeSale}
                  className="w-full rounded-xl bg-navy text-white font-semibold py-3.5 text-sm disabled:opacity-50"
                >
                  {saving ? "Saving…" : "Complete sale"}
                </button>
              </div>
            </>
          )}

          {mode === "list" && (
            <ul className="space-y-2">
              {sales.length === 0 && (
                <p className="text-sm text-gray-500 text-center py-8">No sales yet.</p>
              )}
              {sales.map((s) => (
                <li
                  key={s.id}
                  className="rounded-2xl bg-white/90 border border-white px-4 py-3 shadow-sm"
                >
                  <div className="flex justify-between">
                    <p className="text-sm font-semibold text-navy">
                      ₦{Number(s.total).toLocaleString()}
                    </p>
                    <span className="text-xs text-emerald-600 font-medium">Done</span>
                  </div>
                  <p className="text-[11px] text-gray-500 mt-0.5">
                    {new Date(s.created_at).toLocaleString()}
                  </p>
                  {s.note && (
                    <p className="text-[11px] text-gray-600 mt-1">{s.note}</p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
        <BottomNav role={role} />
      </main>

      {/* Desktop */}
      <div className="hidden md:flex min-h-screen bg-[#E8ECF2]">
        <DeskSidebar shopName={shopName} role={role} />
        <div className="flex-1 flex flex-col min-w-0">
          <header className="h-14 shrink-0 bg-white border-b border-gray-200 flex items-center justify-between px-8">
            <div className="flex items-center gap-4">
              <BackButton label="Back" />
              <div>
                <h1 className="text-sm font-semibold text-navy">🧾 Sales</h1>
                <p className="text-xs text-gray-500">Search · receipt cart · complete</p>
              </div>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setMode("new")}
                className={`text-xs font-semibold px-3 py-1.5 rounded-lg ${
                  mode === "new" ? "bg-navy text-white" : "border border-gray-200 text-navy"
                }`}
              >
                New sale
              </button>
              <button
                type="button"
                onClick={() => setMode("list")}
                className={`text-xs font-semibold px-3 py-1.5 rounded-lg ${
                  mode === "list" ? "bg-navy text-white" : "border border-gray-200 text-navy"
                }`}
              >
                History
              </button>
            </div>
          </header>

          <div className="flex-1 overflow-auto p-8">
            {error && (
              <div className="mb-4">
                <Banner tone="err">{error}</Banner>
              </div>
            )}
            {ok && (
              <div className="mb-4 flex gap-3 items-start">
                <div className="flex-1">
                  <Banner tone="ok">{ok}</Banner>
                </div>
                <button
                  type="button"
                  onClick={newSale}
                  className="text-xs font-semibold text-navy border border-navy rounded-lg px-3 py-2"
                >
                  New sale
                </button>
              </div>
            )}

            {mode === "new" ? (
              <div className="grid grid-cols-12 gap-6">
                <section className="col-span-7 bg-white rounded-xl border border-gray-200 shadow-sm p-5">
                  <h2 className="text-sm font-semibold text-navy mb-3">Search goods</h2>
                  {searchBlock}
                </section>
                <section className="col-span-5 space-y-4">
                  {receipt}
                  <div className="bg-white rounded-xl border border-gray-200 p-4 space-y-3">
                    <label className="block text-xs font-semibold text-gray-600">
                      Customer name (optional)
                    </label>
                    <input
                      value={customer}
                      onChange={(e) => setCustomer(e.target.value)}
                      placeholder="Walk-in if empty"
                      className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm"
                    />
                    <button
                      type="button"
                      disabled={saving || cart.length === 0}
                      onClick={completeSale}
                      className="w-full rounded-lg bg-navy text-white font-semibold py-2.5 text-sm disabled:opacity-50"
                    >
                      {saving ? "Saving…" : "Complete sale"}
                    </button>
                  </div>
                </section>
              </div>
            ) : (
              <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-gray-50 text-[11px] uppercase text-gray-500">
                      <th className="px-5 py-2.5 text-left">When</th>
                      <th className="px-3 py-2.5 text-left">Customer / note</th>
                      <th className="px-3 py-2.5 text-left">Total</th>
                      <th className="px-5 py-2.5 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {sales.map((s) => (
                      <tr key={s.id}>
                        <td className="px-5 py-2.5 text-gray-600">
                          {new Date(s.created_at).toLocaleString()}
                        </td>
                        <td className="px-3 py-2.5 text-gray-600">{s.note || "Walk-in"}</td>
                        <td className="px-3 py-2.5 font-semibold text-navy">
                          ₦{Number(s.total).toLocaleString()}
                        </td>
                        <td className="px-5 py-2.5 text-right text-emerald-600 text-xs font-semibold">
                          Done
                        </td>
                      </tr>
                    ))}
                    {sales.length === 0 && (
                      <tr>
                        <td colSpan={4} className="px-5 py-8 text-center text-gray-500">
                          No sales yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}

function Tab({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex-1 rounded-xl py-2.5 text-sm font-semibold ${
        active ? "bg-navy text-white" : "bg-white text-navy border border-gray-200"
      }`}
    >
      {children}
    </button>
  );
}

function Banner({ tone, children }: { tone: "err" | "ok"; children: React.ReactNode }) {
  return (
    <p
      className={`text-sm rounded-xl px-3 py-2.5 ${
        tone === "err"
          ? "text-red-600 bg-red-50"
          : "text-emerald-800 bg-emerald-50"
      }`}
    >
      {children}
    </p>
  );
}
