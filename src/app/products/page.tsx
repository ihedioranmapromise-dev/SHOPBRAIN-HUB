"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { BrandMark } from "@/components/BrandMark";
import { BottomNav } from "@/components/BottomNav";
import { BackButton } from "@/components/BackButton";
import { ShopSwitcher } from "@/components/ShopSwitcher";
import { DeskSidebar } from "@/components/DeskSidebar";
import { useShop } from "@/lib/shop-context";
import { parseStockListText, type OcrLine } from "@/lib/ocr-parse";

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
const LOW = 5;

export default function ProductsPage() {
  const router = useRouter();
  const { active, tick, userId } = useShop();
  const shopId = active?.shop_id ?? null;
  const role = active?.role ?? "staff";
  const trackCost = active?.shop.track_cost !== false;
  const canSeeCost =
    role === "owner" || (!!active?.permissions.see_cost && trackCost);
  const canRestock = role === "owner" || !!active?.permissions.restock;
  const canAdjust = role === "owner" || !!active?.permissions.adjust_stock;
  const canView = role === "owner" || active?.permissions.view_stock !== false;

  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [snapMode, setSnapMode] = useState(false);
  const [snapPreview, setSnapPreview] = useState<string | null>(null);
  const [ocrText, setOcrText] = useState("");
  const [ocrLines, setOcrLines] = useState<OcrLine[]>([]);
  const [editId, setEditId] = useState<string | null>(null);
  const [adjustId, setAdjustId] = useState<string | null>(null);
  const [adjustDelta, setAdjustDelta] = useState("0");
  const [adjustReason, setAdjustReason] = useState("");
  const [restockId, setRestockId] = useState<string | null>(null);
  const [restockQty, setRestockQty] = useState("");

  const [name, setName] = useState("");
  const [unit, setUnit] = useState("pcs");
  const [quantity, setQuantity] = useState("0");
  const [sellPrice, setSellPrice] = useState("");
  const [costPrice, setCostPrice] = useState("");
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function load() {
    if (!shopId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const supabase = createClient();
    const { data, error: err } = await supabase
      .from("products")
      .select("id, name, unit, quantity, unit_price, cost_price, locked, image_url")
      .eq("shop_id", shopId)
      .order("created_at", { ascending: false });

    if (err) setError(err.message);
    else setProducts((data as Product[]) ?? []);
    setLoading(false);
  }

  useEffect(() => {
    if (!active) return;
    if (!canView) return;
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shopId, tick]);

  async function logMovement(
    productId: string,
    kind: string,
    delta: number,
    after: number,
    reason?: string
  ) {
    if (!shopId) return;
    const supabase = createClient();
    await supabase.from("stock_movements").insert({
      shop_id: shopId,
      product_id: productId,
      kind,
      quantity_delta: delta,
      quantity_after: after,
      reason: reason || null,
      created_by: userId,
    });
  }

  function onSnapFile(file: File | null) {
    if (!file) return;
    const url = URL.createObjectURL(file);
    setSnapPreview(url);
    setSnapMode(true);
    setEditId(null);
    setShowForm(false);
    setOcrLines([]);
    setOcrText("");
  }

  function runOcrParse() {
    const lines = parseStockListText(ocrText);
    setOcrLines(lines);
    if (lines.length === 0) setError("No lines detected — paste text from the list photo.");
    else setError(null);
  }

  async function importOcrLines() {
    if (!shopId || ocrLines.length === 0) return;
    setSaving(true);
    setError(null);
    const supabase = createClient();
    for (const line of ocrLines) {
      if (!line.name.trim()) continue;
      const { data, error: err } = await supabase
        .from("products")
        .insert({
          shop_id: shopId,
          name: line.name.trim(),
          unit: line.unit || "pcs",
          quantity: line.quantity || 0,
          unit_price: line.unit_price || null,
          cost_price: line.cost_price || null,
          locked: false,
        })
        .select("id, quantity")
        .single();
      if (!err && data) {
        await logMovement(data.id, "ocr_import", Number(data.quantity), Number(data.quantity), "OCR/snap import");
      }
    }
    setSaving(false);
    setMsg(`Imported ${ocrLines.length} line(s) — review prices`);
    setOcrLines([]);
    setOcrText("");
    setSnapMode(false);
    await load();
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
    const qty = Number(quantity) || 0;
    const payload = {
      name: name.trim(),
      unit,
      quantity: qty,
      unit_price: sellPrice === "" ? null : Number(sellPrice),
      cost_price: costPrice === "" ? null : Number(costPrice),
      updated_at: new Date().toISOString(),
    };

    if (editId) {
      const prev = products.find((p) => p.id === editId);
      const { error: err } = await supabase.from("products").update(payload).eq("id", editId);
      if (!err && prev) {
        const delta = qty - Number(prev.quantity);
        if (delta !== 0) await logMovement(editId, "adjust", delta, qty, "Edit quantity");
      }
      setSaving(false);
      if (err) {
        setError(err.message);
        return;
      }
    } else {
      const { data, error: err } = await supabase
        .from("products")
        .insert({ shop_id: shopId, ...payload, locked: false })
        .select("id")
        .single();
      setSaving(false);
      if (err) {
        setError(err.message);
        return;
      }
      if (data) await logMovement(data.id, "restock", qty, qty, "New item");
    }

    resetForm();
    if (!snapMode) setShowForm(false);
    await load();
  }

  async function doRestock() {
    if (!restockId || !canRestock) return;
    const add = Number(restockQty);
    if (!add || add <= 0) return;
    const p = products.find((x) => x.id === restockId);
    if (!p) return;
    const next = Number(p.quantity) + add;
    const supabase = createClient();
    await supabase
      .from("products")
      .update({ quantity: next, updated_at: new Date().toISOString() })
      .eq("id", restockId);
    await logMovement(restockId, "restock", add, next, "Restock");
    setRestockId(null);
    setRestockQty("");
    setMsg(`Restocked +${add}`);
    await load();
  }

  async function doAdjust() {
    if (!adjustId || !canAdjust) return;
    const delta = Number(adjustDelta);
    if (!adjustReason.trim()) {
      setError("Reason required for adjust");
      return;
    }
    const p = products.find((x) => x.id === adjustId);
    if (!p) return;
    const next = Math.max(0, Number(p.quantity) + delta);
    const supabase = createClient();
    await supabase
      .from("products")
      .update({ quantity: next, updated_at: new Date().toISOString() })
      .eq("id", adjustId);
    await logMovement(adjustId, "adjust", delta, next, adjustReason.trim());
    setAdjustId(null);
    setAdjustDelta("0");
    setAdjustReason("");
    setMsg("Stock adjusted");
    await load();
  }

  async function toggleLock(p: Product) {
    if (role !== "owner") return;
    const supabase = createClient();
    await supabase.from("products").update({ locked: !p.locked }).eq("id", p.id);
    await load();
  }

  async function removeProduct(id: string) {
    if (role !== "owner") return;
    if (!confirm("Remove this item from stock?")) return;
    const supabase = createClient();
    await supabase.from("products").delete().eq("id", id);
    await load();
  }

  const valuation = useMemo(() => {
    if (!canSeeCost) return null;
    return products.reduce(
      (s, p) => s + Number(p.quantity) * Number(p.cost_price || 0),
      0
    );
  }, [products, canSeeCost]);

  const lowCount = products.filter(
    (p) => Number(p.quantity) > 0 && Number(p.quantity) <= LOW
  ).length;
  const finishedCount = products.filter((p) => Number(p.quantity) <= 0).length;

  if (!active) {
    return (
      <main className="min-h-screen flex items-center justify-center text-sm text-gray-500">
        Loading…
      </main>
    );
  }

  if (!canView) {
    return (
      <main className="min-h-screen flex items-center justify-center px-4">
        <p className="text-sm text-navy">No stock access for your role.</p>
      </main>
    );
  }

  const body = (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-2">
        <div className="rounded-xl bg-white border p-3">
          <p className="text-[10px] text-gray-500">Items</p>
          <p className="text-lg font-bold text-navy">{products.length}</p>
        </div>
        <div className="rounded-xl bg-white border p-3">
          <p className="text-[10px] text-gray-500">Low / done</p>
          <p className="text-lg font-bold text-amber-700">
            {lowCount}/{finishedCount}
          </p>
        </div>
        <div className="rounded-xl bg-white border p-3">
          <p className="text-[10px] text-gray-500">Stock value</p>
          <p className="text-sm font-bold text-navy">
            {valuation != null ? `₦${valuation.toLocaleString()}` : "—"}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => {
            resetForm();
            setSnapMode(false);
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
        <div className="rounded-2xl overflow-hidden border bg-black">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={snapPreview} alt="Snap" className="w-full max-h-40 object-contain" />
          <div className="bg-navy p-3 space-y-2">
            <p className="text-[11px] text-gray-300">
              OCR: paste text you read from the photo (or type lines). Format tip: Name qty cost
              sell — one item per line.
            </p>
            <textarea
              value={ocrText}
              onChange={(e) => setOcrText(e.target.value)}
              rows={4}
              placeholder={"Ankara blue 12 3500 5000\nLace white 5 8000 12000"}
              className="w-full rounded-lg text-sm p-2 text-navy"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={runOcrParse}
                className="flex-1 rounded-lg bg-gold text-navy text-xs font-bold py-2"
              >
                Parse list
              </button>
              {ocrLines.length > 0 && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={importOcrLines}
                  className="flex-1 rounded-lg bg-white text-navy text-xs font-bold py-2"
                >
                  Import {ocrLines.length}
                </button>
              )}
            </div>
            {ocrLines.length > 0 && (
              <ul className="text-[11px] text-gray-200 max-h-28 overflow-y-auto">
                {ocrLines.map((l, i) => (
                  <li key={i}>
                    {l.name} · {l.quantity} · cost {l.cost_price} · sell {l.unit_price}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {showForm && (
        <form onSubmit={saveProduct} className="rounded-2xl bg-white border p-4 space-y-3 shadow-sm">
          <p className="text-sm font-semibold text-navy">{editId ? "Edit item" : "New product"}</p>
          <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Item name" className={inputClass} />
          <div className="grid grid-cols-2 gap-2">
            <select value={unit} onChange={(e) => setUnit(e.target.value)} className={inputClass + " bg-white"}>
              {UNITS.map((u) => (
                <option key={u} value={u}>{u}</option>
              ))}
            </select>
            <input value={quantity} onChange={(e) => setQuantity(e.target.value)} placeholder="Qty" className={inputClass} />
          </div>
          <div className={`grid gap-2 ${canSeeCost ? "grid-cols-2" : "grid-cols-1"}`}>
            {canSeeCost && (
              <input value={costPrice} onChange={(e) => setCostPrice(e.target.value)} placeholder="Cost ₦" className={inputClass} />
            )}
            <input value={sellPrice} onChange={(e) => setSellPrice(e.target.value)} placeholder="Sell ₦" className={inputClass} />
          </div>
          {error && <p className="text-sm text-red-600">{error}</p>}
          <div className="flex gap-2">
            <button type="button" onClick={() => { setShowForm(false); resetForm(); }} className="flex-1 border rounded-xl py-3 text-sm">Close</button>
            <button type="submit" disabled={saving} className="flex-[2] bg-navy text-white rounded-xl py-3 text-sm font-semibold">{saving ? "…" : "Save"}</button>
          </div>
        </form>
      )}

      {restockId && (
        <div className="rounded-2xl bg-white border p-4 space-y-2">
          <p className="text-sm font-semibold">Restock</p>
          <input value={restockQty} onChange={(e) => setRestockQty(e.target.value)} placeholder="Add qty" className={inputClass} />
          <div className="flex gap-2">
            <button type="button" onClick={() => setRestockId(null)} className="flex-1 border rounded-xl py-2 text-sm">Cancel</button>
            <button type="button" onClick={doRestock} className="flex-1 bg-navy text-white rounded-xl py-2 text-sm">Add stock</button>
          </div>
        </div>
      )}

      {adjustId && (
        <div className="rounded-2xl bg-white border p-4 space-y-2">
          <p className="text-sm font-semibold">Adjust (damage / count)</p>
          <input value={adjustDelta} onChange={(e) => setAdjustDelta(e.target.value)} placeholder="Delta e.g. -2 or 3" className={inputClass} />
          <input value={adjustReason} onChange={(e) => setAdjustReason(e.target.value)} placeholder="Reason required" className={inputClass} />
          <div className="flex gap-2">
            <button type="button" onClick={() => setAdjustId(null)} className="flex-1 border rounded-xl py-2 text-sm">Cancel</button>
            <button type="button" onClick={doAdjust} className="flex-1 bg-navy text-white rounded-xl py-2 text-sm">Apply</button>
          </div>
        </div>
      )}

      {msg && <p className="text-sm text-emerald-700">{msg}</p>}
      {error && !showForm && <p className="text-sm text-red-600">{error}</p>}
      {loading && <p className="text-sm text-gray-500">Loading…</p>}

      <ul className="space-y-2">
        {products.map((p) => {
          const finished = Number(p.quantity) <= 0;
          const low = !finished && Number(p.quantity) <= LOW;
          return (
            <li
              key={p.id}
              className={`rounded-2xl border px-4 py-3 ${
                finished ? "bg-red-50 border-red-200" : low ? "bg-amber-50 border-amber-200" : "bg-white border-gray-100"
              }`}
            >
              <div className="flex justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-semibold text-navy text-sm truncate">
                    {p.locked ? "🔒 " : ""}{p.name}
                  </p>
                  <p className="text-xs text-gray-500">
                    {Number(p.quantity)} {p.unit || "pcs"}
                    {finished && <span className="ml-2 text-red-600 font-semibold">Finished</span>}
                    {low && <span className="ml-2 text-amber-700 font-semibold">Low</span>}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-semibold">₦{Number(p.unit_price ?? 0).toLocaleString()}</p>
                  {canSeeCost && p.cost_price != null && (
                    <p className="text-[11px] text-gray-400">cost ₦{Number(p.cost_price).toLocaleString()}</p>
                  )}
                </div>
              </div>
              <div className="flex flex-wrap gap-2 mt-2">
                <button type="button" onClick={() => openEdit(p)} className="text-[11px] bg-gray-100 rounded-lg px-2 py-1">Edit</button>
                {canRestock && (
                  <button type="button" onClick={() => setRestockId(p.id)} className="text-[11px] bg-gray-100 rounded-lg px-2 py-1">Restock</button>
                )}
                {canAdjust && (
                  <button type="button" onClick={() => setAdjustId(p.id)} className="text-[11px] bg-gray-100 rounded-lg px-2 py-1">Adjust</button>
                )}
                {role === "owner" && (
                  <>
                    <button type="button" onClick={() => toggleLock(p)} className="text-[11px] bg-gray-100 rounded-lg px-2 py-1">{p.locked ? "Unlock" : "Lock"}</button>
                    <button type="button" onClick={() => removeProduct(p.id)} className="text-[11px] text-red-600 bg-red-50 rounded-lg px-2 py-1">Remove</button>
                  </>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );

  return (
    <>
      <main className="md:hidden min-h-screen app-mesh pb-24">
        <header className="sticky top-0 z-10 bg-navy text-white px-4 py-3">
          <div className="max-w-lg mx-auto">
            <div className="flex justify-between items-center">
              <BackButton light />
              <ShopSwitcher light />
            </div>
            <div className="flex items-center gap-2 mt-2">
              <BrandMark size="sm" />
              <div>
                <p className="text-[10px] text-gold font-semibold">📦 STOCK</p>
                <h1 className="font-semibold text-sm">{active.shop.name}</h1>
              </div>
            </div>
          </div>
        </header>
        <div className="max-w-lg mx-auto px-4 pt-4">{body}</div>
        <BottomNav role={role} />
      </main>

      <div className="hidden md:flex min-h-screen bg-[#E8ECF2]">
        <DeskSidebar shopName={active.shop.name} role={role} />
        <div className="flex-1 flex flex-col min-w-0">
          <header className="h-14 bg-white border-b flex items-center justify-between px-8">
            <div className="flex items-center gap-4">
              <BackButton />
              <div>
                <h1 className="text-sm font-semibold text-navy">📦 Stock</h1>
                <p className="text-xs text-gray-500">Restock · adjust · OCR · valuation</p>
              </div>
            </div>
            <ShopSwitcher />
          </header>
          <div className="p-8 max-w-2xl">{body}</div>
        </div>
      </div>
    </>
  );
}

const inputClass =
  "w-full rounded-xl border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-gold bg-white";
