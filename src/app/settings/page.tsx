"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { BrandMark } from "@/components/BrandMark";
import { BottomNav } from "@/components/BottomNav";
import { BackButton } from "@/components/BackButton";
import { DeskSidebar } from "@/components/DeskSidebar";
import { ShopSwitcher } from "@/components/ShopSwitcher";
import { useShop } from "@/lib/shop-context";

export default function SettingsPage() {
  const router = useRouter();
  const { active, refresh, memberships } = useShop();
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [type, setType] = useState("fabrics");
  const [locationType, setLocationType] = useState("shop");
  const [city, setCity] = useState("");
  const [address, setAddress] = useState("");
  const [phone, setPhone] = useState("");
  const [sellMode, setSellMode] = useState("mixed");
  const [trackQuantity, setTrackQuantity] = useState(true);
  const [trackCost, setTrackCost] = useState(true);
  const [allowCredit, setAllowCredit] = useState(true);
  const [requireCustomer, setRequireCustomer] = useState(true);
  const [lowStock, setLowStock] = useState("5");
  const [ownerName, setOwnerName] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const isOwner = active?.role === "owner";

  useEffect(() => {
    (async () => {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user?.email) setEmail(user.email);
      if (!active) return;

      const { data } = await supabase
        .from("shops")
        .select(
          "name, type, location_type, city, address, phone, sell_mode, track_quantity, track_cost, allow_credit, require_customer_on_credit, low_stock_threshold, owner_display_name"
        )
        .eq("id", active.shop_id)
        .single();

      if (!data) return;
      setName(data.name || "");
      setType(data.type || "fabrics");
      setLocationType(data.location_type || "shop");
      setCity(data.city || "");
      setAddress(data.address || "");
      setPhone(data.phone || "");
      setSellMode(data.sell_mode || "mixed");
      setTrackQuantity(data.track_quantity !== false);
      setTrackCost(data.track_cost !== false);
      setAllowCredit(data.allow_credit !== false);
      setRequireCustomer(data.require_customer_on_credit !== false);
      setLowStock(String(data.low_stock_threshold ?? 5));
      setOwnerName(data.owner_display_name || active.display_name || "");
    })();
  }, [active]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!active || !isOwner) return;
    setSaving(true);
    setError(null);
    setMsg(null);
    const supabase = createClient();
    const { error: err } = await supabase
      .from("shops")
      .update({
        name: name.trim(),
        type,
        location_type: locationType,
        city: city.trim() || null,
        address: address.trim() || null,
        phone: phone.trim() || null,
        sell_mode: sellMode,
        track_quantity: trackQuantity,
        track_cost: trackCost,
        allow_credit: allowCredit,
        require_customer_on_credit: requireCustomer,
        low_stock_threshold: Number(lowStock) || 5,
        owner_display_name: ownerName.trim() || null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", active.shop_id)
      .eq("owner_id", active.shop.owner_id);

    setSaving(false);
    if (err) {
      setError(
        err.message.includes("allow_credit") || err.message.includes("column")
          ? "Run migrate_v5_payment_split.sql in Supabase SQL Editor, then save again."
          : err.message
      );
      return;
    }
    setMsg("Settings saved for this location");
    await refresh();
  }

  async function logout() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  if (!active) {
    return (
      <main className="min-h-screen flex items-center justify-center text-sm text-gray-500">
        Loading…
      </main>
    );
  }

  const body = (
    <div className="space-y-4">
      <div className="rounded-2xl bg-white border border-gray-100 p-4 shadow-sm">
        <p className="text-xs text-gray-500">Signed in</p>
        <p className="text-sm font-semibold text-navy">{email || "—"}</p>
        <p className="text-[11px] text-gray-400 mt-1 capitalize">
          {active.display_name || active.role} · {active.role}
        </p>
      </div>

      <div className="rounded-2xl bg-white border border-gray-100 p-4 shadow-sm space-y-2">
        <p className="text-sm font-semibold text-navy">Quick links</p>
        <Link href="/locations" className="block text-sm text-navy font-medium underline">
          📍 Manage locations (shops / warehouse / branch)
        </Link>
        <Link href="/staff" className="block text-sm text-navy font-medium underline">
          👥 Staff & access
        </Link>
        <Link href="/money" className="block text-sm text-navy font-medium underline">
          💰 Money (cash · transfer · debt)
        </Link>
        <p className="text-[11px] text-gray-500 pt-1">
          You have {memberships.length} location{memberships.length === 1 ? "" : "s"} on this account.
        </p>
      </div>

      {isOwner ? (
        <form onSubmit={save} className="rounded-2xl bg-white border border-gray-100 p-4 shadow-sm space-y-3">
          <p className="text-sm font-semibold text-navy">This location</p>
          <p className="text-[11px] text-gray-500 -mt-1">Edits apply to the shop selected in the switcher.</p>

          <Field label="Owner name on records">
            <input value={ownerName} onChange={(e) => setOwnerName(e.target.value)} className={inputClass} />
          </Field>
          <Field label="Shop / place name" required>
            <input required value={name} onChange={(e) => setName(e.target.value)} className={inputClass} />
          </Field>
          <Field label="Business type">
            <select value={type} onChange={(e) => setType(e.target.value)} className={inputClass + " bg-white"}>
              <option value="fabrics">Fabrics</option>
              <option value="electronics">Electronics</option>
              <option value="supermarket">Supermarket</option>
              <option value="other">Other</option>
            </select>
          </Field>
          <Field label="Location type">
            <select value={locationType} onChange={(e) => setLocationType(e.target.value)} className={inputClass + " bg-white"}>
              <option value="shop">Shop</option>
              <option value="warehouse">Warehouse</option>
              <option value="branch">Branch</option>
            </select>
          </Field>
          <Field label="Address">
            <input value={address} onChange={(e) => setAddress(e.target.value)} className={inputClass} />
          </Field>
          <Field label="City / area">
            <input value={city} onChange={(e) => setCity(e.target.value)} className={inputClass} />
          </Field>
          <Field label="Phone">
            <input value={phone} onChange={(e) => setPhone(e.target.value)} className={inputClass} />
          </Field>
          <Field label="Usual customer pay style">
            <select value={sellMode} onChange={(e) => setSellMode(e.target.value)} className={inputClass + " bg-white"}>
              <option value="cash">Mostly cash</option>
              <option value="transfer">Mostly transfer</option>
              <option value="mixed">Cash + transfer + credit</option>
            </select>
          </Field>

          <Toggle label="Track stock quantities" checked={trackQuantity} onChange={setTrackQuantity} />
          <Toggle label="Track cost price" checked={trackCost} onChange={setTrackCost} />
          <Toggle label="Allow credit sales" checked={allowCredit} onChange={setAllowCredit} />
          <Toggle label="Require customer name when credit is used" checked={requireCustomer} onChange={setRequireCustomer} />

          <Field label="Low-stock threshold (qty)">
            <input value={lowStock} onChange={(e) => setLowStock(e.target.value)} inputMode="numeric" className={inputClass} />
          </Field>

          {error && <p className="text-sm text-red-600 bg-red-50 rounded-xl px-3 py-2">{error}</p>}
          {msg && <p className="text-sm text-emerald-700 bg-emerald-50 rounded-xl px-3 py-2">{msg}</p>}

          <button type="submit" disabled={saving} className="w-full rounded-xl bg-navy text-white font-semibold py-3 text-sm disabled:opacity-60">
            {saving ? "Saving…" : "Save settings"}
          </button>
        </form>
      ) : (
        <div className="rounded-2xl bg-white border p-4 text-sm text-gray-600">
          Only the owner can change shop settings. You can still log out below.
        </div>
      )}

      <div className="rounded-2xl bg-white border border-gray-100 p-4 text-xs text-gray-500">
        <p className="font-semibold text-navy text-sm mb-1">About ShopBrain</p>
        <p>Phone + desk accounting for high-stock shops. Currency: ₦ NGN.</p>
        <p className="mt-1">Demo stays separate for prospects; this is your live hub.</p>
      </div>

      <button type="button" onClick={logout} className="w-full text-sm text-red-600 py-3 font-semibold">
        Log out
      </button>
    </div>
  );

  return (
    <>
      <main className="md:hidden min-h-screen app-mesh pb-24">
        <header className="bg-navy text-white px-4 py-3">
          <div className="max-w-lg mx-auto">
            <div className="flex justify-between items-center">
              <BackButton light />
              <ShopSwitcher light />
            </div>
            <div className="flex items-center gap-2 mt-2">
              <BrandMark size="sm" />
              <div>
                <p className="text-[10px] text-gold font-semibold">⚙️ SETTINGS</p>
                <h1 className="font-semibold text-sm">{active.shop.name}</h1>
              </div>
            </div>
          </div>
        </header>
        <div className="max-w-lg mx-auto px-4 pt-4">{body}</div>
        <BottomNav role={active.role} />
      </main>

      <div className="hidden md:flex min-h-screen bg-[#E8ECF2]">
        <DeskSidebar shopName={active.shop.name} role={active.role} />
        <div className="flex-1 flex flex-col min-w-0">
          <header className="h-14 bg-white border-b flex items-center justify-between px-8">
            <div className="flex items-center gap-4">
              <BackButton />
              <div>
                <h1 className="text-sm font-semibold text-navy">⚙️ Settings</h1>
                <p className="text-xs text-gray-500">Location · money defaults · account</p>
              </div>
            </div>
            <ShopSwitcher />
          </header>
          <div className="p-8 max-w-lg">{body}</div>
        </div>
      </div>
    </>
  );
}

const inputClass =
  "w-full rounded-xl border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-gold";

function Field({ label, required, children }: { label: string; required?: boolean; children: React.ReactNode }) {
  return (
    <div>
      <label className="block text-xs font-semibold text-gray-600 mb-1">
        {label}
        {required ? <span className="text-red-500"> *</span> : null}
      </label>
      {children}
    </div>
  );
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className="w-full flex items-center gap-3 rounded-xl border border-gray-200 p-3 text-left"
    >
      <span className={`h-5 w-5 rounded-md border flex items-center justify-center text-xs ${checked ? "bg-navy border-navy text-white" : "border-gray-300"}`}>
        {checked ? "✓" : ""}
      </span>
      <span className="text-sm font-medium text-navy">{label}</span>
    </button>
  );
}
