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
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const [mode, setMode] = useState<"new" | "list">("new");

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
      .limit(20);

    setSales((saleRows as SaleRow[]) ?? []);
    setLoading(false);
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function addToCart(p: Product) {
    if (p.locked) {
      setError("This item is locked by the owner.");
      return;
    }
    const price = Number(p.unit_price ?? 0);
    if (price <= 0) {
      setError("Set a selling price on this item in Stock first.");
      return;
    }
    const max = Number(p.quantity);
    if (max <= 0) {
      setError("No quantity left for this item.");
      return;
    }
    setError(null);
    setCart((prev) => {
      const existing = prev.find((l) => l.productId === p.id);
      if (existing) {
        if (existing.qty >= max) return prev;
        return prev.map((l) =>
          l.productId === p.id ? { ...l, qty: l.qty + 1 } : l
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

  const total = useMemo(
    () => cart.reduce((s, l) => s + l.qty * l.unitPrice, 0),
    [cart]
  );

  async function completeSale() {
    if (!shopId || cart.length === 0) return;
    setSaving(true);
    setError(null);
    setOk(null);

    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    const { data: sale, error: saleErr } = await supabase
      .from("sales")
      .insert({
        shop_id: shopId,
        created_by: user?.id ?? null,
        total,
        note: null,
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

    // Reduce stock for each line
    for (const line of cart) {
      const prod = products.find((p) => p.id === line.productId);
      if (!prod) continue;
      const nextQty = Math.max(0, Number(prod.quantity) - line.qty);
      await supabase
        .from("products")
        .update({ quantity: nextQty, updated_at: new Date().toISOString() })
        .eq("id", line.productId);
    }

    setCart([]);
    setOk(`Sale recorded · ₦${total.toLocaleString()}`);
    setSaving(false);
    await load();
  }

  const sellable = products.filter((p) => !p.locked && Number(p.quantity) > 0);

  return (
    <>
      {/* Mobile */}
      <main className="md:hidden min-h-screen app-mesh pb-24">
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
          {ok && <Banner tone="ok">{ok}</Banner>}

          {mode === "new" && (
            <>
              <section className="rounded-2xl bg-white/90 border border-white p-4 shadow-sm">
                <p className="text-xs font-semibold text-gray-500 mb-2">Tap item to add</p>
                {loading && <p className="text-sm text-gray-500">Loading…</p>}
                {!loading && sellable.length === 0 && (
                  <p className="text-sm text-gray-500">
                    No sellable stock.{" "}
                    <Link href="/products" className="text-navy font-semibold underline">
                      Add stock
                    </Link>
                  </p>
                )}
                <ul className="space-y-2 max-h-48 overflow-y-auto">
                  {sellable.map((p) => (
                    <li key={p.id}>
                      <button
                        type="button"
                        onClick={() => addToCart(p)}
                        className="w-full text-left rounded-xl border border-gray-100 px-3 py-2.5 flex justify-between gap-2 hover:border-gold/40"
                      >
                        <span className="min-w-0">
                          <span className="block text-sm font-medium text-navy truncate">
                            {p.name}
                          </span>
                          <span className="text-[11px] text-gray-500">
                            {Number(p.quantity)} {p.unit || "pcs"}
                          </span>
                        </span>
                        <span className="text-sm font-semibold text-navy shrink-0">
                          ₦{Number(p.unit_price ?? 0).toLocaleString()}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>

              <section className="rounded-2xl bg-white/95 border border-white p-4 shadow-sm space-y-3">
                <p className="text-sm font-semibold text-navy">Cart</p>
                {cart.length === 0 && (
                  <p className="text-sm text-gray-500">Empty — tap stock above.</p>
                )}
                {cart.map((l) => (
                  <div key={l.productId} className="flex items-center gap-2">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-navy truncate">{l.name}</p>
                      <p className="text-[11px] text-gray-500">
                        ₦{l.unitPrice.toLocaleString()} / {l.unit}
                      </p>
                    </div>
                    <input
                      type="number"
                      min={1}
                      max={l.maxQty}
                      value={l.qty}
                      onChange={(e) => setLineQty(l.productId, Number(e.target.value))}
                      className="w-16 rounded-lg border border-gray-200 px-2 py-1.5 text-sm text-center"
                    />
                    <p className="w-20 text-right text-sm font-semibold text-navy">
                      ₦{(l.qty * l.unitPrice).toLocaleString()}
                    </p>
                  </div>
                ))}
                <div className="flex justify-between items-center pt-2 border-t border-gray-100">
                  <span className="text-sm font-semibold text-gray-600">Total</span>
                  <span className="text-lg font-bold text-navy">
                    ₦{total.toLocaleString()}
                  </span>
                </div>
                <button
                  type="button"
                  disabled={saving || cart.length === 0}
                  onClick={completeSale}
                  className="w-full rounded-xl bg-navy text-white font-semibold py-3 text-sm disabled:opacity-50"
                >
                  {saving ? "Saving…" : "Complete sale"}
                </button>
              </section>
            </>
          )}

          {mode === "list" && (
            <ul className="space-y-2">
              {sales.length === 0 && (
                <p className="text-sm text-gray-500 text-center py-8">No sales yet today.</p>
              )}
              {sales.map((s) => (
                <li
                  key={s.id}
                  className="rounded-2xl bg-white/90 border border-white px-4 py-3 flex justify-between shadow-sm"
                >
                  <div>
                    <p className="text-sm font-semibold text-navy">
                      ₦{Number(s.total).toLocaleString()}
                    </p>
                    <p className="text-[11px] text-gray-500">
                      {new Date(s.created_at).toLocaleString()}
                    </p>
                  </div>
                  <span className="text-xs text-emerald-600 font-medium self-center">Done</span>
                </li>
              ))}
            </ul>
          )}
        </div>
        <BottomNav />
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
                <p className="text-xs text-gray-500">Record sale · reduce stock</p>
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
            {error && <div className="mb-4"><Banner tone="err">{error}</Banner></div>}
            {ok && <div className="mb-4"><Banner tone="ok">{ok}</Banner></div>}

            {mode === "new" ? (
              <div className="grid grid-cols-12 gap-6">
                <section className="col-span-7 bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
                  <div className="px-5 py-3.5 border-b border-gray-100">
                    <h2 className="text-sm font-semibold text-navy">Stock to sell</h2>
                  </div>
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="bg-gray-50 text-[11px] uppercase text-gray-500">
                        <th className="px-5 py-2 text-left">Item</th>
                        <th className="px-3 py-2 text-left">Qty</th>
                        <th className="px-3 py-2 text-left">Price</th>
                        <th className="px-5 py-2 text-right">Add</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {sellable.map((p) => (
                        <tr key={p.id} className="hover:bg-gray-50">
                          <td className="px-5 py-2.5 font-medium text-navy">{p.name}</td>
                          <td className="px-3 py-2.5 text-gray-600">
                            {Number(p.quantity)} {p.unit || "pcs"}
                          </td>
                          <td className="px-3 py-2.5">
                            ₦{Number(p.unit_price ?? 0).toLocaleString()}
                          </td>
                          <td className="px-5 py-2.5 text-right">
                            <button
                              type="button"
                              onClick={() => addToCart(p)}
                              className="text-xs font-semibold text-navy bg-gray-100 rounded-lg px-2.5 py-1"
                            >
                              ＋ Add
                            </button>
                          </td>
                        </tr>
                      ))}
                      {!loading && sellable.length === 0 && (
                        <tr>
                          <td colSpan={4} className="px-5 py-8 text-center text-gray-500 text-sm">
                            No sellable stock.{" "}
                            <Link href="/products" className="text-navy font-semibold underline">
                              Open stock
                            </Link>
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </section>

                <section className="col-span-5 bg-white rounded-xl border border-gray-200 shadow-sm p-5 h-fit">
                  <h2 className="text-sm font-semibold text-navy mb-3">Cart</h2>
                  {cart.length === 0 && (
                    <p className="text-sm text-gray-500">Add items from the left.</p>
                  )}
                  <ul className="space-y-3">
                    {cart.map((l) => (
                      <li key={l.productId} className="flex items-center gap-2">
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium truncate">{l.name}</p>
                          <p className="text-[11px] text-gray-500">
                            ₦{l.unitPrice.toLocaleString()} ×
                          </p>
                        </div>
                        <input
                          type="number"
                          min={1}
                          max={l.maxQty}
                          value={l.qty}
                          onChange={(e) => setLineQty(l.productId, Number(e.target.value))}
                          className="w-16 rounded-lg border border-gray-200 px-2 py-1 text-sm text-center"
                        />
                        <span className="w-20 text-right text-sm font-semibold">
                          ₦{(l.qty * l.unitPrice).toLocaleString()}
                        </span>
                      </li>
                    ))}
                  </ul>
                  <div className="flex justify-between mt-4 pt-3 border-t border-gray-100">
                    <span className="font-semibold text-gray-600">Total</span>
                    <span className="text-xl font-bold text-navy">₦{total.toLocaleString()}</span>
                  </div>
                  <button
                    type="button"
                    disabled={saving || cart.length === 0}
                    onClick={completeSale}
                    className="mt-4 w-full rounded-lg bg-navy text-white font-semibold py-2.5 text-sm disabled:opacity-50"
                  >
                    {saving ? "Saving…" : "Complete sale"}
                  </button>
                </section>
              </div>
            ) : (
              <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-gray-50 text-[11px] uppercase text-gray-500">
                      <th className="px-5 py-2.5 text-left">When</th>
                      <th className="px-3 py-2.5 text-left">Total</th>
                      <th className="px-5 py-2.5 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {sales.map((s) => (
                      <tr key={s.id}>
                        <td className="px-5 py-3 text-gray-600">
                          {new Date(s.created_at).toLocaleString()}
                        </td>
                        <td className="px-3 py-3 font-semibold text-navy">
                          ₦{Number(s.total).toLocaleString()}
                        </td>
                        <td className="px-5 py-3 text-right text-emerald-600 text-xs font-semibold">
                          Done
                        </td>
                      </tr>
                    ))}
                    {sales.length === 0 && (
                      <tr>
                        <td colSpan={3} className="px-5 py-10 text-center text-gray-500">
                          No sales recorded yet.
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
        tone === "err" ? "text-red-600 bg-red-50" : "text-emerald-700 bg-emerald-50"
      }`}
    >
      {children}
    </p>
  );
}
