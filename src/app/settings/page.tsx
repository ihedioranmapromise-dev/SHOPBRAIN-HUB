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
import { PasswordField } from "@/components/PasswordField";
import { useShop } from "@/lib/shop-context";
import { copyText } from "@/lib/clipboard";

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
  const [storeEnabled, setStoreEnabled] = useState(false);
  const [storeSlug, setStoreSlug] = useState("");
  const [supportEmail, setSupportEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);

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
          "name, type, business_label, location_type, city, address, phone, sell_mode, track_quantity, track_cost, allow_credit, require_customer_on_credit, low_stock_threshold, owner_display_name, receipt_header, receipt_footer, store_enabled, store_slug, support_email"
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
      setStoreEnabled(!!data.store_enabled);
      setStoreSlug(data.store_slug || "");
      setSupportEmail(data.support_email || "");
    })();
  }, [active]);

  const storeUrl =
    typeof window !== "undefined" && storeSlug
      ? `${window.location.origin}/store/${storeSlug}`
      : storeSlug
        ? `https://shopbrain-hub.vercel.app/store/${storeSlug}`
        : "";

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!active || !isOwner) return;
    setSaving(true);
    setError(null);
    setMsg(null);
    const supabase = createClient();
    const slug = storeSlug
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, "-")
      .replace(/-+/g, "-")
      .replace(/^-|-$/g, "");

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
        store_enabled: storeEnabled,
        store_slug: storeEnabled && slug ? slug : null,
        support_email: supportEmail.trim() || null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", active.shop_id);

    setSaving(false);
    if (err) {
      setError(
        err.message.includes("store_") || err.message.includes("receipt_")
          ? "Run migrate_v8_storefront_complete.sql then save again."
          : err.message
      );
      return;
    }
    if (slug) setStoreSlug(slug);
    setMsg("Settings saved");
    await refresh();
  }

  async function changePassword(e: React.FormEvent) {
    e.preventDefault();
    if (!newPassword || newPassword.length < 6) {
      setError("Password at least 6 characters");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("Passwords do not match");
      return;
    }
    setSaving(true);
    setError(null);
    const supabase = createClient();
    const { error: err } = await supabase.auth.updateUser({ password: newPassword });
    setSaving(false);
    if (err) {
      setError(err.message);
      return;
    }
    setNewPassword("");
    setConfirmPassword("");
    setMsg("Password updated");
  }

  async function copyStore() {
    if (!storeUrl) return;
    const ok = await copyText(storeUrl);
    setCopied(ok);
    setTimeout(() => setCopied(false), 2000);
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
        …
      </main>
    );
  }

  const body = (
    <div className="space-y-4 page-shell">
      <div className="card-lift p-4">
        <p className="text-xs text-gray-500">Signed in</p>
        <p className="text-sm font-semibold text-navy">{email || "—"}</p>
      </div>

      {isOwner && (
        <form onSubmit={changePassword} className="card-lift p-4 space-y-3">
          <p className="text-sm font-semibold text-navy">Account · change password</p>
          <PasswordField value={newPassword} onChange={setNewPassword} placeholder="New password" />
          <PasswordField value={confirmPassword} onChange={setConfirmPassword} placeholder="Confirm" />
          <button type="submit" disabled={saving} className="w-full rounded-xl bg-navy text-white text-sm font-semibold py-2.5">
            Update password
          </button>
        </form>
      )}

      <div className="card-lift p-4 space-y-2">
        <p className="text-sm font-semibold text-navy">Quick links</p>
        <Link href="/locations" className="block text-sm text-navy font-medium underline">📍 Locations</Link>
        <Link href="/staff" className="block text-sm text-navy font-medium underline">👥 Staff</Link>
        <Link href="/orders" className="block text-sm text-navy font-medium underline">🛒 Store orders</Link>
        <Link href="/reports" className="block text-sm text-navy font-medium underline">📊 Reports</Link>
        <Link href="/export" className="block text-sm text-navy font-medium underline">⬇️ Export</Link>
        <Link href="/about" className="block text-sm text-navy font-medium underline">About</Link>
        <Link href="/support" className="block text-sm text-navy font-medium underline">Support</Link>
        <p className="text-[11px] text-gray-500">{memberships.length} location(s)</p>
      </div>

      {isOwner && <ReceiptAccessNote />}

      {isOwner ? (
        <form onSubmit={save} className="card-lift p-4 space-y-3">
          <p className="text-sm font-semibold text-navy">Online store</p>
          <Toggle label="Enable customer store" checked={storeEnabled} onChange={setStoreEnabled} />
          <Field label="Store link name (slug)">
            <input
              value={storeSlug}
              onChange={(e) => setStoreSlug(e.target.value)}
              placeholder="my-shop-name"
              className={inputClass}
            />
            <p className="text-[10px] text-gray-400 mt-1">Letters, numbers, dashes only</p>
          </Field>
          {storeEnabled && storeSlug && (
            <div className="rounded-xl bg-teal-50 border border-teal-100 p-3 space-y-2">
              <p className="text-xs break-all text-navy">{storeUrl}</p>
              <div className="flex gap-2">
                <button type="button" onClick={copyStore} className="rounded-lg bg-navy text-white text-xs font-semibold px-3 py-1.5">
                  {copied ? "Copied" : "Copy link"}
                </button>
                <a
                  href={`https://wa.me/?text=${encodeURIComponent(`Shop with us: ${storeUrl}`)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-lg border border-navy text-navy text-xs font-semibold px-3 py-1.5"
                >
                  WhatsApp
                </a>
              </div>
            </div>
          )}

          <Field label="Support email">
            <input value={supportEmail} onChange={(e) => setSupportEmail(e.target.value)} className={inputClass} placeholder="you@email.com" />
          </Field>

          <p className="text-sm font-semibold text-navy pt-2">This location</p>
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
              placeholder="e.g. Ebuka Gadgets"
              className={inputClass}
            />
          </Field>
          <Field label="Category">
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

          <p className="text-sm font-semibold text-navy pt-2">Receipt</p>
          <Field label="Header">
            <textarea value={receiptHeader} onChange={(e) => setReceiptHeader(e.target.value)} rows={2} className={inputClass} />
          </Field>
          <Field label="Footer">
            <textarea value={receiptFooter} onChange={(e) => setReceiptFooter(e.target.value)} rows={2} className={inputClass} />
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
            {saving ? "…" : "Save settings"}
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
            <div className="flex justify-between">
              <BackButton light />
              <ShopSwitcher light />
            </div>
            <div className="flex items-center gap-2 mt-2">
              <BrandMark size="sm" />
              <div>
                <p className="text-[10px] text-teal-300 font-semibold">SETTINGS</p>
                <h1 className="font-semibold text-sm">{active.shop.name}</h1>
              </div>
            </div>
          </div>
        </header>
        <div className="max-w-lg mx-auto px-4 pt-4">{body}</div>
        <BottomNav role={active.role} />
      </main>
      <div className="hidden md:flex min-h-screen desk-canvas">
        <DeskSidebar shopName={active.shop.name} role={active.role} />
        <div className="flex-1 flex flex-col min-w-0">
          <header className="h-14 bg-white/80 backdrop-blur border-b flex items-center justify-between px-8">
            <div className="flex items-center gap-4">
              <BackButton />
              <h1 className="text-sm font-semibold text-navy">Settings</h1>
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
  "w-full rounded-xl border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-teal-500 bg-white";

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

function Toggle({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className="w-full flex items-center gap-3 rounded-xl border border-gray-200 p-3 text-left bg-white"
    >
      <span
        className={`h-5 w-5 rounded-md border flex items-center justify-center text-xs ${
          checked ? "bg-navy border-navy text-white" : "border-gray-300"
        }`}
      >
        {checked ? "✓" : ""}
      </span>
      <span className="text-sm font-medium text-navy">{label}</span>
    </button>
  );
}
