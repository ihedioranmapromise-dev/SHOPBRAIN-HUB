"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { BrandMark } from "@/components/BrandMark";

type Product = {
  id: string;
  name: string;
  quantity: number;
  unit_price: number | null;
  locked: boolean;
};

type CartLine = { productId: string; name: string; unitPrice: number; qty: number; max: number };

export default function PublicStorePage() {
  const { slug } = useParams<{ slug: string }>();
  const [shop, setShop] = useState<{ id: string; name: string; phone: string | null } | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [cart, setCart] = useState<CartLine[]>([]);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!slug) return;
    (async () => {
      const supabase = createClient();
      const { data: s } = await supabase
        .from("shops")
        .select("id, name, phone, store_enabled")
        .eq("store_slug", slug)
        .eq("store_enabled", true)
        .maybeSingle();
      if (!s) {
        setError("Store not found or offline");
        return;
      }
      setShop({ id: s.id, name: s.name, phone: s.phone });
      const { data: prods } = await supabase
        .from("products")
        .select("id, name, quantity, unit_price, locked")
        .eq("shop_id", s.id)
        .order("name");
      setProducts(
        ((prods as Product[]) ?? []).filter(
          (p) => !p.locked && Number(p.quantity) > 0 && Number(p.unit_price ?? 0) > 0
        )
      );
    })();
  }, [slug]);

  const total = useMemo(
    () => cart.reduce((s, l) => s + l.qty * l.unitPrice, 0),
    [cart]
  );

  function add(p: Product) {
    setCart((prev) => {
      const ex = prev.find((l) => l.productId === p.id);
      if (ex) {
        if (ex.qty >= Number(p.quantity)) return prev;
        return prev.map((l) =>
          l.productId === p.id ? { ...l, qty: l.qty + 1 } : l
        );
      }
      return [
        ...prev,
        {
          productId: p.id,
          name: p.name,
          unitPrice: Number(p.unit_price),
          qty: 1,
          max: Number(p.quantity),
        },
      ];
    });
  }

  async function placeOrder() {
    if (!shop || cart.length === 0) return;
    if (!name.trim()) {
      setError("Your name is required");
      return;
    }
    setSaving(true);
    setError(null);
    const supabase = createClient();
    const { data: order, error: err } = await supabase
      .from("store_orders")
      .insert({
        shop_id: shop.id,
        customer_name: name.trim(),
        customer_phone: phone.trim() || null,
        customer_note: note.trim() || null,
        status: "pending",
        total,
      })
      .select("id")
      .single();
    if (err || !order) {
      setSaving(false);
      setError(
        err?.message?.includes("store_orders")
          ? "Store not ready — owner must run migrate_v8"
          : err?.message || "Could not place order"
      );
      return;
    }
    await supabase.from("store_order_items").insert(
      cart.map((l) => ({
        order_id: order.id,
        product_id: l.productId,
        product_name: l.name,
        quantity: l.qty,
        unit_price: l.unitPrice,
        line_total: l.qty * l.unitPrice,
      }))
    );
    setSaving(false);
    setCart([]);
    setOk(`Order sent. Total ₦${total.toLocaleString()}. Shop will confirm.`);
  }

  if (error && !shop) {
    return (
      <main className="min-h-screen flex items-center justify-center p-4 text-sm text-red-600">{error}</main>
    );
  }

  return (
    <main className="min-h-screen app-mesh pb-10">
      <header className="bg-navy text-white px-4 py-4">
        <div className="max-w-lg mx-auto flex items-center gap-3">
          <BrandMark size="sm" />
          <div>
            <p className="text-[10px] text-teal-300 font-semibold">STORE</p>
            <h1 className="font-semibold">{shop?.name || "…"}</h1>
          </div>
        </div>
      </header>
      <div className="max-w-lg mx-auto px-4 pt-4 space-y-4 page-shell">
        {ok && <p className="text-sm text-emerald-700 bg-emerald-50 rounded-xl px-3 py-2">{ok}</p>}
        {error && shop && <p className="text-sm text-red-600">{error}</p>}
        <ul className="space-y-2">
          {products.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                onClick={() => add(p)}
                className="w-full card-lift px-4 py-3 flex justify-between text-left text-sm"
              >
                <span>
                  {p.name}
                  <span className="block text-[11px] text-gray-400">{Number(p.quantity)} left</span>
                </span>
                <span className="font-semibold text-navy">₦{Number(p.unit_price).toLocaleString()}</span>
              </button>
            </li>
          ))}
        </ul>

        {cart.length > 0 && (
          <div className="card-lift p-4 space-y-2">
            <p className="text-sm font-semibold text-navy">Your order</p>
            {cart.map((l) => (
              <div key={l.productId} className="flex justify-between text-xs">
                <span>
                  {l.name} ×{l.qty}
                </span>
                <span>₦{(l.qty * l.unitPrice).toLocaleString()}</span>
              </div>
            ))}
            <p className="text-right font-bold">₦{total.toLocaleString()}</p>
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" className="w-full rounded-xl border px-3 py-2 text-sm" />
            <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Phone" className="w-full rounded-xl border px-3 py-2 text-sm" />
            <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note (optional)" className="w-full rounded-xl border px-3 py-2 text-sm" />
            <button
              type="button"
              disabled={saving}
              onClick={placeOrder}
              className="w-full rounded-xl bg-navy text-white font-semibold py-3 text-sm"
            >
              {saving ? "…" : "Place order"}
            </button>
          </div>
        )}
      </div>
    </main>
  );
}
