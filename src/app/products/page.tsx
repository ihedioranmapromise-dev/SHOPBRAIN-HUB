"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { BrandMark } from "@/components/BrandMark";
import { BottomNav } from "@/components/BottomNav";
import { BackButton } from "@/components/BackButton";

type Product = {
  id: string;
  name: string;
  unit: string | null;
  quantity: number;
  unit_price: number | null;
  cost_price: number | null;
  locked: boolean;
  image_url: string | null;
};

const UNITS = ["pcs", "yard", "meter", "roll", "pair", "set", "carton", "dozen", "kg", "bag"];

export default function ProductsPage() {
  const router = useRouter();

  const [shopId, setShopId] = useState<string | null>(null);
  const [role, setRole] = useState("owner");
  const [trackCost, setTrackCost] = useState(true);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [snapMode, setSnapMode] = useState(false);
  const [snapPreview, setSnapPreview] = useState<string | null>(null);
  const [editId, setEditId] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [unit, setUnit] = useState("pcs");
  const [quantity, setQuantity] = useState("0");
  const [sellPrice, setSellPrice] = useState("");
  const [costPrice, setCostPrice] = useState("");
  const [saving, setSaving] = useState(false);

  const isOwner = role === "owner";
  const showCost = isOwner && trackCost;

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
      .select("shop_id, role, shops(id, track_cost)")
      .eq("user_id", user.id)
      .limit(1)
      .maybeSingle();

    if (!membership) {
      router.push("/onboarding");
      return;
    }

    const sid = membership.shop_id as string;
    setShopId(sid);
    setRole(membership.role);
    const shop = membership.shops as unknown as { track_cost?: boolean };
    if (typeof shop?.track_cost === "boolean") setTrackCost(shop.track_cost);

    const { data, error: err } = await supabase
      .from("products")
      .select("id, name, unit, quantity, unit_price, cost_price, locked, image_url")
      .eq("shop_id", sid)
      .order("created_at", { ascending: false });

    if (err) setError(err.message);
    else setProducts((data as Product[]) ?? []);
    setLoading(false);
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function onSnapFile(file: File | null) {
    if (!file) return;
    const url = URL.createObjectURL(file);
    setSnapPreview(url);
    setSnapMode(true);
    setEditId(null);
    setShowForm(true);
  }

  function openEdit(p: Product) {
    setEditId(p.id);
    setName(p.name);
    setUnit(p.unit || "pcs");
    setQuantity(String(p.quantity ?? 0));
    setSellPrice(p.unit_price != null ? String(p.unit_price) : "");
    setCostPrice(p.cost_price != null ? String(p.cost_price) : "");
    setSnapMode(false);
    setShowForm(true);
  }

  function resetForm() {
    setName("");
    setQuantity("0");
    setSellPrice("");
    setCostPrice("");
    setEditId(null);
  }

  async function saveProduct(e: React.FormEvent) {
    e.preventDefault();
    if (!shopId || !name.trim()) return;
    setSaving(true);
    setError(null);
    const supabase = createClient();
    const payload = {
      name: name.trim(),
      unit,
      quantity: Number(quantity) || 0,
      unit_price: sellPrice === "" ? null : Number(sellPrice),
      cost_price: costPrice === "" ? null : Number(costPrice),
    };

    const { error: err } = editId
      ? await supabase.from("products").update(payload).eq("id", editId)
      : await supabase.from("products").insert({
          shop_id: shopId,
          ...payload,
          image_url: null,
          locked: false,
        });

    setSaving(false);
    if (err) {
      setError(err.message);
      return;
    }
    resetForm();
    if (!snapMode) setShowForm(false);
    await load();
  }

  async function toggleLock(p: Product) {
    if (!isOwner) return;
    const supabase = createClient();
    await supabase.from("products").update({ locked: !p.locked }).eq("id", p.id);
    await load();
  }

  async function removeProduct(id: string) {
    if (!isOwner) return;
    if (!confirm("Remove this item from stock?")) return;
    const supabase = createClient();
    await supabase.from("products").delete().eq("id", id);
    await load();
  }

  const empty = !loading && products.length === 0;

  const marginHint = useMemo(() => {
    const s = Number(sellPrice);
    const c = Number(costPrice);
    if (!sellPrice || !costPrice || Number.isNaN(s) || Number.isNaN(c)) return null;
    return s - c;
  }, [sellPrice, costPrice]);

  return (
    <main className="min-h-screen app-mesh pb-24">
      <header className="sticky top-0 z-10 bg-navy text-white px-4 py-3 shadow-md">
        <div className="max-w-lg mx-auto">
          <div className="flex items-center justify-between gap-3">
            <BackButton light label="Back" />
            <Link href="/desk" className="text-xs text-gray-300 shrink-0">
              💻 Desk
            </Link>
          </div>
          <div className="flex items-center gap-2 mt-2 min-w-0">
            <BrandMark size="sm" />
            <div className="min-w-0">
              <p className="text-[10px] text-gold font-semibold tracking-wide">📦 STOCK</p>
              <h1 className="font-semibold text-sm truncate">Products & prices</h1>
            </div>
          </div>
        </div>
      </header>

      <div className="max-w-lg mx-auto px-4 pt-4 space-y-4">
        {empty && (
          <div className="rounded-2xl bg-white/90 border border-gold/30 p-4 shadow-sm">
            <p className="text-sm font-semibold text-navy">Shop ready. Add your stock.</p>
            <p className="text-xs text-gray-500 mt-1">
              📷 Snap a list for reference, then enter unit, cost, and selling price.
            </p>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => {
              resetForm();
              setSnapMode(false);
              setSnapPreview(null);
              setShowForm(true);
            }}
            className="rounded-xl bg-navy text-white text-sm font-semibold py-3"
          >
            ＋ Add item
          </button>
          <label className="rounded-xl border-2 border-navy/20 bg-white text-navy text-sm font-semibold py-3 text-center cursor-pointer">
            📷 Snap list
            <input
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={(e) => onSnapFile(e.target.files?.[0] ?? null)}
            />
          </label>
        </div>

        {snapPreview && (
          <div className="rounded-2xl overflow-hidden border border-gray-200 bg-black shadow-md">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={snapPreview} alt="Stock list snap" className="w-full max-h-48 object-contain" />
            <p className="text-[11px] text-gray-300 px-3 py-2 bg-navy">
              Reference only — type each line (name, qty, cost, sell).
            </p>
          </div>
        )}

        {showForm && (
          <form
            onSubmit={saveProduct}
            className="rounded-2xl bg-white/95 border border-white shadow-md p-4 space-y-3"
          >
            <p className="text-sm font-semibold text-navy">
              {editId ? "✏️ Edit item" : snapMode ? "📷 Add from snap" : "＋ New product"}
            </p>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Item name"
              className={inputClass}
            />
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[11px] font-semibold text-gray-500">Unit</label>
                <select
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                  className={inputClass + " bg-white"}
                >
                  {UNITS.map((u) => (
                    <option key={u} value={u}>
                      {u}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-[11px] font-semibold text-gray-500">Quantity</label>
                <input
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  inputMode="decimal"
                  className={inputClass}
                />
              </div>
            </div>
            <div className={`grid gap-2 ${showCost ? "grid-cols-2" : "grid-cols-1"}`}>
              {showCost && (
                <div>
                  <label className="text-[11px] font-semibold text-gray-500">Cost (₦)</label>
                  <input
                    value={costPrice}
                    onChange={(e) => setCostPrice(e.target.value)}
                    inputMode="decimal"
                    placeholder="0"
                    className={inputClass}
                  />
                </div>
              )}
              <div>
                <label className="text-[11px] font-semibold text-gray-500">Sell (₦)</label>
                <input
                  value={sellPrice}
                  onChange={(e) => setSellPrice(e.target.value)}
                  inputMode="decimal"
                  placeholder="0"
                  className={inputClass}
                />
              </div>
            </div>
            {showCost && marginHint !== null && (
              <p className="text-xs text-gray-500">
                Margin / unit:{" "}
                <span className="font-semibold text-navy">₦{marginHint.toLocaleString()}</span>
              </p>
            )}
            {error && <p className="text-sm text-red-600">{error}</p>}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowForm(false);
                  setSnapMode(false);
                  resetForm();
                }}
                className="flex-1 rounded-xl border border-gray-200 py-3 text-sm"
              >
                Close
              </button>
              <button
                type="submit"
                disabled={saving}
                className="flex-[2] rounded-xl bg-navy text-white font-semibold py-3 text-sm disabled:opacity-60"
              >
                {saving ? "Saving…" : editId ? "Update" : snapMode ? "Save & next" : "Save"}
              </button>
            </div>
          </form>
        )}

        {loading && <p className="text-sm text-gray-500 text-center py-8">Loading stock…</p>}

        {empty && !showForm && (
          <div className="rounded-2xl border border-dashed border-gray-300 bg-white/60 p-8 text-center">
            <p className="text-2xl mb-2">📦</p>
            <p className="text-sm font-semibold text-navy">No items yet</p>
          </div>
        )}

        <ul className="space-y-2">
          {products.map((p) => {
            const finished = Number(p.quantity) <= 0;
            return (
              <li
                key={p.id}
                className={`rounded-2xl border px-4 py-3 shadow-sm ${
                  finished
                    ? "bg-red-50/80 border-red-200"
                    : "bg-white/90 border-white"
                }`}
              >
                <div className="flex justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-semibold text-navy text-sm truncate">
                      {p.locked ? "🔒 " : ""}
                      {p.name}
                    </p>
                    <p className="text-xs text-gray-500 mt-0.5">
                      {Number(p.quantity)} {p.unit || "pcs"}
                      {finished && (
                        <span className="ml-2 text-red-600 font-semibold">Finished</span>
                      )}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-sm font-semibold text-navy">
                      ₦{Number(p.unit_price ?? 0).toLocaleString()}
                    </p>
                    {showCost && p.cost_price != null && (
                      <p className="text-[11px] text-gray-400">
                        cost ₦{Number(p.cost_price).toLocaleString()}
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex gap-2 mt-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() => openEdit(p)}
                    className="text-[11px] font-medium text-navy bg-gray-100 rounded-lg px-2.5 py-1"
                  >
                    ✏️ Edit
                  </button>
                  {isOwner && (
                    <>
                      <button
                        type="button"
                        onClick={() => toggleLock(p)}
                        className="text-[11px] font-medium text-navy bg-gray-100 rounded-lg px-2.5 py-1"
                      >
                        {p.locked ? "Unlock" : "🔒 Lock"}
                      </button>
                      <button
                        type="button"
                        onClick={() => removeProduct(p.id)}
                        className="text-[11px] font-medium text-red-600 bg-red-50 rounded-lg px-2.5 py-1"
                      >
                        Remove
                      </button>
                    </>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </div>

      <BottomNav role={role} />
    </main>
  );
}

const inputClass =
  "w-full rounded-xl border border-gray-200 px-3 py-3 text-base outline-none focus:border-gold bg-white";
