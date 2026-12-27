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
import { ReceiptAccessNote } from "@/components/ReceiptAccessNote";
import { useShop } from "@/lib/shop-context";

export default function SettingsPage() {
  const router = useRouter();
  const { active, refresh, memberships } = useShop();
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [businessLabel, setBusinessLabel] = useState("");
  const [type, setType] = useState("other");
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
  const [receiptHeader, setReceiptHeader] = useState("");
  const [receiptFooter, setReceiptFooter] = useState("Thank you · moph");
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
          "name, type, business_label, location_type, city, address, phone, sell_mode, track_quantity, track_cost, allow_credit, require_customer_on_credit, low_stock_threshold, owner_display_name, receipt_header, receipt_footer"
        )
        .eq("id", active.shop_id)
        .single();

      if (!data) return;
      setName(data.name || "");
      setBusinessLabel(data.business_label || data.type || "");
      setType(data.type || "other");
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
      setReceiptHeader(data.receipt_header || "");
      setReceiptFooter(data.receipt_footer || "Thank you · moph");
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
        type: type || "other",
        business_label: businessLabel.trim() || null,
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
        receipt_header: receiptHeader.trim() || null,
        receipt_footer: receiptFooter.trim() || null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", active.shop_id);

    setSaving(false);
    if (err) {
      setError(
        err.message.includes("receipt_") || err.message.includes("business_label")
          ? "Run migrate_v6_receipts.sql in Supabase SQL Editor, then save again."
          : err.message
      );
      return;
    }
    setMsg("Settings saved");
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
      <main className="min-h-screen flex items-center justify-center text-sm text-gray-500 page-shell">
        Opening settings…
      </main>
    );
  }

  const body = (
    <div className="space-y-4 page-shell">
      <div className="card-lift p-4">
        <p className="text-xs text-gray-500">Signed in</p>
        <p className="text-sm font-semibold text-navy">{email || "—"}</p>
      </div>

      <div className="card-lift p-4 space-y-2">
        <p className="text-sm font-semibold text-navy">Quick links</p>
        <Link href="/locations" className="block text-sm text-navy font-medium underline">📍 Locations</Link>
        <Link href="/staff" className="block text-sm text-navy font-medium underline">👥 Staff</Link>
        <Link href="/money" className="block text-sm text-navy font-medium underline">💰 Money</Link>
        <p className="text-[11px] text-gray-500">{memberships.length} location(s)</p>
      </div>

      {isOwner && <ReceiptAccessNote />}

      {isOwner ? (
        <form onSubmit={save} className="card-lift p-4 space-y-3">
          <p className="text-sm font-semibold text-navy">This location</p>
          <Field label="Owner name">
            <input value={ownerName} onChange={(e) => setOwnerName(e.target.value)} className={inputClass} />
          </Field>
          <Field label="Shop / place name" required>
            <input required value={name} onChange={(e) => setName(e.target.value)} className={inputClass} />
          </Field>
          <Field label="Business type (type your own)">
            <input
              value={businessLabel}
              onChange={(e) => setBusinessLabel(e.target.value)}
              placeholder="e.g. Ebuka Gadgets · Ankara wholesale"
              className={inputClass}
            />
            <p className="text-[10px] text-gray-400 mt-1">Free text — shows on your records. Not limited to a list.</p>
          </Field>
          <Field label="Category (optional)">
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
          <Field label="City">
            <input value={city} onChange={(e) => setCity(e.target.value)} className={inputClass} />
          </Field>
          <Field label="Phone">
            <input value={phone} onChange={(e) => setPhone(e.target.value)} className={inputClass} />
          </Field>

          <p className="text-sm font-semibold text-navy pt-2">Receipt print & WhatsApp</p>
          <p className="text-[11px] text-gray-500 -mt-1">
            Printer: use Print on any receipt — your phone/laptop connects the printer (USB, Wi‑Fi, or Save as PDF). No paid cloud printer needed.
          </p>
          <Field label="Receipt header (top lines)">
            <textarea
              value={receiptHeader}
              onChange={(e) => setReceiptHeader(e.target.value)}
              rows={2}
              placeholder="Address · phone · slogan"
              className={inputClass}
            />
          </Field>
          <Field label="Receipt footer (e.g. moph)">
            <textarea
              value={receiptFooter}
              onChange={(e) => setReceiptFooter(e.target.value)}
              rows={2}
              placeholder="Thank you · moph"
              className={inputClass}
            />
          </Field>

          <Toggle label="Track quantities" checked={trackQuantity} onChange={setTrackQuantity} />
          <Toggle label="Track cost" checked={trackCost} onChange={setTrackCost} />
          <Toggle label="Allow credit" checked={allowCredit} onChange={setAllowCredit} />
          <Toggle label="Customer name required on credit" checked={requireCustomer} onChange={setRequireCustomer} />
          <Field label="Low-stock threshold">
            <input value={lowStock} onChange={(e) => setLowStock(e.target.value)} className={inputClass} />
          </Field>

          {error && <p className="text-sm text-red-600">{error}</p>}
          {msg && <p className="text-sm text-emerald-700">{msg}</p>}
          <button type="submit" disabled={saving} className="w-full rounded-xl bg-navy text-white font-semibold py-3 text-sm">
            {saving ? "Saving…" : "Save settings"}
          </button>
        </form>
      ) : (
        <div className="card-lift p-4 text-sm text-gray-600">Only owner edits settings.</div>
      )}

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
            <div className="flex justify-between"><BackButton light /><ShopSwitcher light /></div>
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
                <p className="text-xs text-gray-500">Receipt · access · location</p>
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
  "w-full rounded-xl border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-gold bg-white";

function Field({ label, required, children }: { label: string; required?: boolean; children: React.ReactNode }) {
  return (
    <div>
      <label className="block text-xs font-semibold text-gray-600 mb-1">
        {label}{required ? <span className="text-red-500"> *</span> : null}
      </label>
      {children}
    </div>
  );
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button type="button" onClick={() => onChange(!checked)} className="w-full flex items-center gap-3 rounded-xl border border-gray-200 p-3 text-left bg-white">
      <span className={`h-5 w-5 rounded-md border flex items-center justify-center text-xs ${checked ? "bg-navy border-navy text-white" : "border-gray-300"}`}>{checked ? "✓" : ""}</span>
      <span className="text-sm font-medium text-navy">{label}</span>
    </button>
  );
}
