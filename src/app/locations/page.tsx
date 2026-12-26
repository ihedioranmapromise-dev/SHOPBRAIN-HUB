"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { BrandMark } from "@/components/BrandMark";
import { BackButton } from "@/components/BackButton";
import { BottomNav } from "@/components/BottomNav";
import { useShop } from "@/lib/shop-context";
import { OWNER_PERMISSIONS } from "@/lib/permissions";

const LOCATION_TYPES = [
  { value: "shop", label: "Shop" },
  { value: "warehouse", label: "Warehouse" },
  { value: "branch", label: "Branch" },
] as const;

export default function LocationsPage() {
  const router = useRouter();
  const { memberships, refresh, setActiveShopId, active } = useShop();
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [name, setName] = useState("");
  const [locationType, setLocationType] = useState("shop");
  const [city, setCity] = useState("");
  const [address, setAddress] = useState("");
  const [phone, setPhone] = useState("");
  const [editId, setEditId] = useState<string | null>(null);

  const isOwner = active?.role === "owner" || memberships.some((m) => m.role === "owner");

  useEffect(() => {
    if (!isOwner && memberships.length > 0) {
      // staff may view list of their locations only via switcher
    }
  }, [isOwner, memberships]);

  function startEdit(shopId: string) {
    const m = memberships.find((x) => x.shop_id === shopId);
    if (!m || m.role !== "owner") return;
    setEditId(shopId);
    setName(m.shop.name);
    setLocationType(m.shop.location_type || "shop");
    setCity(m.shop.city || "");
    setAddress(m.shop.address || "");
    setPhone(m.shop.phone || "");
    setMsg(null);
    setError(null);
  }

  function startCreate() {
    setEditId(null);
    setName("");
    setLocationType("shop");
    setCity("");
    setAddress("");
    setPhone("");
    setMsg(null);
    setError(null);
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      setError("Name is required");
      return;
    }
    setSaving(true);
    setError(null);
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      router.push("/login");
      return;
    }

    const payload = {
      name: name.trim(),
      location_type: locationType,
      city: city.trim() || null,
      address: address.trim() || null,
      phone: phone.trim() || null,
      type: "other",
    };

    if (editId) {
      const { error: err } = await supabase
        .from("shops")
        .update({ ...payload, updated_at: new Date().toISOString() })
        .eq("id", editId)
        .eq("owner_id", user.id);
      setSaving(false);
      if (err) {
        setError(
          err.message.includes("location_type")
            ? "Run supabase/migrate_v3_multishop_permissions.sql in Supabase, then retry."
            : err.message
        );
        return;
      }
      setMsg("Location updated");
    } else {
      const { data: shop, error: err } = await supabase
        .from("shops")
        .insert({
          owner_id: user.id,
          ...payload,
          currency: "NGN",
          track_quantity: true,
          track_cost: true,
        })
        .select("id")
        .single();

      if (err || !shop) {
        setSaving(false);
        setError(
          err?.message.includes("location_type")
            ? "Run supabase/migrate_v3_multishop_permissions.sql in Supabase, then retry."
            : err?.message ?? "Could not create"
        );
        return;
      }

      const { error: memErr } = await supabase.from("shop_members").insert({
        shop_id: shop.id,
        user_id: user.id,
        role: "owner",
        display_name: user.email?.split("@")[0] || "Owner",
        permissions: OWNER_PERMISSIONS,
      });

      setSaving(false);
      if (memErr) {
        setError(memErr.message);
        return;
      }
      setMsg("Location created");
      setActiveShopId(shop.id);
      startCreate();
    }
    await refresh();
  }

  const owned = memberships.filter((m) => m.role === "owner");

  return (
    <main className="min-h-screen app-mesh pb-24">
      <header className="bg-navy text-white px-4 py-3">
        <div className="max-w-lg mx-auto">
          <BackButton light />
          <div className="flex items-center gap-2 mt-2">
            <BrandMark size="sm" />
            <div>
              <p className="text-[10px] text-gold font-semibold">LOCATIONS</p>
              <h1 className="font-semibold text-sm">Shops · branches · warehouse</h1>
            </div>
          </div>
        </div>
      </header>

      <div className="max-w-lg mx-auto px-4 pt-4 space-y-4">
        <p className="text-xs text-gray-500">
          One business, many places. Each has its own stock and sales. Switch anytime from the
          header.
        </p>

        <ul className="space-y-2">
          {owned.map((m) => (
            <li
              key={m.shop_id}
              className="rounded-2xl bg-white border border-gray-100 p-4 shadow-sm"
            >
              <div className="flex justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-semibold text-navy text-sm">{m.shop.name}</p>
                  <p className="text-[11px] text-gold capitalize">
                    {m.shop.location_type || "shop"}
                  </p>
                  {m.shop.address && (
                    <p className="text-xs text-gray-500 mt-1">{m.shop.address}</p>
                  )}
                  {m.shop.city && (
                    <p className="text-xs text-gray-400">{m.shop.city}</p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => startEdit(m.shop_id)}
                  className="text-xs font-semibold text-navy shrink-0"
                >
                  Edit
                </button>
              </div>
            </li>
          ))}
          {owned.length === 0 && (
            <p className="text-sm text-gray-500">No owned locations yet.</p>
          )}
        </ul>

        <form
          onSubmit={save}
          className="rounded-2xl bg-white border border-gray-100 p-4 shadow-sm space-y-3"
        >
          <p className="text-sm font-semibold text-navy">
            {editId ? "Edit location" : "Add location"}
          </p>
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Name e.g. Shop 2 · Main Warehouse"
            className={inputClass}
          />
          <select
            value={locationType}
            onChange={(e) => setLocationType(e.target.value)}
            className={inputClass + " bg-white"}
          >
            {LOCATION_TYPES.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
          <input
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="Address"
            className={inputClass}
          />
          <input
            value={city}
            onChange={(e) => setCity(e.target.value)}
            placeholder="City / area"
            className={inputClass}
          />
          <input
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="Phone"
            className={inputClass}
          />
          {error && <p className="text-sm text-red-600">{error}</p>}
          {msg && <p className="text-sm text-emerald-700">{msg}</p>}
          <div className="flex gap-2">
            {editId && (
              <button
                type="button"
                onClick={startCreate}
                className="flex-1 rounded-xl border border-gray-200 py-3 text-sm"
              >
                Cancel edit
              </button>
            )}
            <button
              type="submit"
              disabled={saving}
              className="flex-[2] rounded-xl bg-navy text-white font-semibold py-3 text-sm disabled:opacity-60"
            >
              {saving ? "Saving…" : editId ? "Save changes" : "Add location"}
            </button>
          </div>
        </form>
      </div>
      <BottomNav role={active?.role || "owner"} />
    </main>
  );
}

const inputClass =
  "w-full rounded-xl border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-gold";
