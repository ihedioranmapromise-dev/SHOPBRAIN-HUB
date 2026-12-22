"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { BrandMark } from "@/components/BrandMark";

const TYPES = [
  { value: "fabrics", label: "Fabrics & textiles" },
  { value: "electronics", label: "Electronics & gadgets" },
  { value: "supermarket", label: "Supermarket / provision" },
  { value: "other", label: "Other high-stock retail" },
] as const;

const SELL_MODES = [
  { value: "cash", label: "Mostly cash" },
  { value: "transfer", label: "Mostly transfer" },
  { value: "mixed", label: "Cash + transfer" },
] as const;

const PRODUCT_RANGES = [
  { value: "1-50", label: "1 – 50 items" },
  { value: "51-200", label: "51 – 200 items" },
  { value: "201-500", label: "201 – 500 items" },
  { value: "500+", label: "500+ items" },
] as const;

const STAFF_INTENT = [
  { value: "solo", label: "Just me for now" },
  { value: "1-2", label: "1 – 2 staff" },
  { value: "3+", label: "3 or more staff" },
] as const;

export default function OnboardingPage() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const [ownerName, setOwnerName] = useState("");
  const [name, setName] = useState("");
  const [type, setType] = useState("fabrics");
  const [city, setCity] = useState("");
  const [address, setAddress] = useState("");
  const [phone, setPhone] = useState("");
  const [currency] = useState("NGN");
  const [sellMode, setSellMode] = useState("mixed");
  const [trackQuantity, setTrackQuantity] = useState(true);
  const [trackCost, setTrackCost] = useState(true);
  const [approxProducts, setApproxProducts] = useState("1-50");
  const [staffIntent, setStaffIntent] = useState("solo");
  const [registrationNote, setRegistrationNote] = useState("");

  async function finish() {
    setError(null);
    setLoading(true);
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setLoading(false);
      router.push("/login");
      return;
    }

    const display =
      ownerName.trim() || user.email?.split("@")[0] || "Owner";

    const { data: shop, error: shopErr } = await supabase
      .from("shops")
      .insert({
        owner_id: user.id,
        name: name.trim(),
        type,
        city: city.trim() || null,
        address: address.trim() || null,
        phone: phone.trim() || null,
        owner_display_name: display,
        currency,
        sell_mode: sellMode,
        track_quantity: trackQuantity,
        track_cost: trackCost,
        approx_products: approxProducts,
        staff_intent: staffIntent,
        registration_note: registrationNote.trim() || null,
      })
      .select("id")
      .single();

    if (shopErr || !shop) {
      setLoading(false);
      setError(
        shopErr?.message?.includes("column")
          ? "Database needs an update. Run supabase/migrate_v1_retouch.sql in Supabase SQL Editor, then try again."
          : shopErr?.message ?? "Could not create shop"
      );
      return;
    }

    const { error: memErr } = await supabase.from("shop_members").insert({
      shop_id: shop.id,
      user_id: user.id,
      role: "owner",
      display_name: display,
    });

    setLoading(false);
    if (memErr) {
      setError(memErr.message);
      return;
    }

    router.push("/products?welcome=1");
    router.refresh();
  }

  function nextFromShop(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      setError("Shop name is required");
      return;
    }
    setError(null);
    setStep(2);
  }

  return (
    <main className="min-h-screen bg-[#F3F5F8] flex flex-col">
      <header className="px-4 pt-safe pt-6 pb-2 max-w-lg mx-auto w-full flex items-center gap-3">
        <BrandMark size="sm" />
        <div>
          <p className="text-[11px] font-semibold tracking-widest text-gold uppercase">
            ShopBrain
          </p>
          <p className="text-xs text-gray-500">Shop setup · step {Math.min(step + 1, 3)} of 3</p>
        </div>
      </header>

      <div className="flex-1 flex items-start justify-center px-4 pb-10 pt-4">
        <div className="w-full max-w-lg">
          {step === 0 && (
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 sm:p-8">
              <BrandMark size="lg" />
              <h1 className="text-2xl font-bold text-navy mt-5 leading-tight">
                Welcome. Let’s set up your shop properly.
              </h1>
              <p className="text-sm text-gray-600 mt-3 leading-relaxed">
                ShopBrain keeps owner control on the phone and sales on the desk.
                Clean stock, clear prices, and a day close you can trust.
              </p>
              <ul className="mt-5 space-y-2 text-sm text-gray-600">
                <li className="flex gap-2">
                  <span className="text-gold font-bold">·</span>
                  Units, cost price, and selling price on every item
                </li>
                <li className="flex gap-2">
                  <span className="text-gold font-bold">·</span>
                  Snap your stock list to add items faster
                </li>
                <li className="flex gap-2">
                  <span className="text-gold font-bold">·</span>
                  Built for fabrics, electronics, and high-stock desks
                </li>
              </ul>
              <button
                type="button"
                onClick={() => setStep(1)}
                className="mt-8 w-full rounded-xl bg-navy text-white font-semibold py-3.5 text-sm active:scale-[0.99]"
              >
                Start setup
              </button>
            </div>
          )}

          {step === 1 && (
            <form
              onSubmit={nextFromShop}
              className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 sm:p-8 space-y-4"
            >
              <h2 className="text-lg font-bold text-navy">Your shop</h2>
              <p className="text-sm text-gray-500 -mt-2">
                Identity used on desk, phone, and reports.
              </p>

              <Field label="Your name (owner)">
                <input
                  value={ownerName}
                  onChange={(e) => setOwnerName(e.target.value)}
                  placeholder="e.g. Promise"
                  className={inputClass}
                />
              </Field>
              <Field label="Shop name" required>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Prime Gadgets"
                  className={inputClass}
                />
              </Field>
              <Field label="Shop type">
                <select
                  value={type}
                  onChange={(e) => setType(e.target.value)}
                  className={inputClass + " bg-white"}
                >
                  {TYPES.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="City / area">
                <input
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="e.g. Lagos · Computer Village"
                  className={inputClass}
                />
              </Field>
              <Field label="Address">
                <input
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Street, market line, shop number"
                  className={inputClass}
                />
              </Field>
              <Field label="Shop phone / WhatsApp">
                <input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="080…"
                  inputMode="tel"
                  className={inputClass}
                />
              </Field>

              {error && <ErrorBox>{error}</ErrorBox>}

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setStep(0)}
                  className="flex-1 rounded-xl border border-gray-200 py-3 text-sm font-medium text-navy"
                >
                  Back
                </button>
                <button
                  type="submit"
                  className="flex-[2] rounded-xl bg-navy text-white font-semibold py-3 text-sm"
                >
                  Continue
                </button>
              </div>
            </form>
          )}

          {step === 2 && (
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 sm:p-8 space-y-4">
              <h2 className="text-lg font-bold text-navy">How you work</h2>
              <p className="text-sm text-gray-500 -mt-2">
                These settings keep stock and profit numbers clean.
              </p>

              <Field label="Currency">
                <input value="₦ Nigerian Naira (NGN)" disabled className={inputClass + " bg-gray-50"} />
              </Field>

              <Field label="How customers usually pay">
                <select
                  value={sellMode}
                  onChange={(e) => setSellMode(e.target.value)}
                  className={inputClass + " bg-white"}
                >
                  {SELL_MODES.map((m) => (
                    <option key={m.value} value={m.value}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </Field>

              <Toggle
                label="Track stock quantities"
                hint="Every sale reduces quantity. Recommended."
                checked={trackQuantity}
                onChange={setTrackQuantity}
              />
              <Toggle
                label="Track cost price"
                hint="Needed for profit. Selling price is always tracked."
                checked={trackCost}
                onChange={setTrackCost}
              />

              <Field label="About how many products?">
                <select
                  value={approxProducts}
                  onChange={(e) => setApproxProducts(e.target.value)}
                  className={inputClass + " bg-white"}
                >
                  {PRODUCT_RANGES.map((r) => (
                    <option key={r.value} value={r.value}>
                      {r.label}
                    </option>
                  ))}
                </select>
              </Field>

              <Field label="Who will use the desk?">
                <select
                  value={staffIntent}
                  onChange={(e) => setStaffIntent(e.target.value)}
                  className={inputClass + " bg-white"}
                >
                  {STAFF_INTENT.map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </Field>

              <Field label="Registration / note (optional)">
                <input
                  value={registrationNote}
                  onChange={(e) => setRegistrationNote(e.target.value)}
                  placeholder="CAC number or short note"
                  className={inputClass}
                />
              </Field>

              {error && <ErrorBox>{error}</ErrorBox>}

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="flex-1 rounded-xl border border-gray-200 py-3 text-sm font-medium text-navy"
                >
                  Back
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={finish}
                  className="flex-[2] rounded-xl bg-navy text-white font-semibold py-3 text-sm disabled:opacity-60"
                >
                  {loading ? "Saving…" : "Finish & add stock"}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}

const inputClass =
  "w-full rounded-xl border border-gray-200 px-3.5 py-3 text-base sm:text-sm outline-none focus:border-gold focus:ring-1 focus:ring-gold/30";

function Field({
  label,
  required,
  children,
}: {
  label: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label className="block text-xs font-semibold text-gray-600 mb-1.5">
        {label}
        {required ? <span className="text-red-500"> *</span> : null}
      </label>
      {children}
    </div>
  );
}

function Toggle({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string;
  hint: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className="w-full flex items-start gap-3 rounded-xl border border-gray-200 p-3.5 text-left"
    >
      <span
        className={`mt-0.5 h-5 w-5 rounded-md border flex items-center justify-center text-xs ${
          checked ? "bg-navy border-navy text-white" : "border-gray-300 bg-white"
        }`}
      >
        {checked ? "✓" : ""}
      </span>
      <span>
        <span className="block text-sm font-semibold text-navy">{label}</span>
        <span className="block text-xs text-gray-500 mt-0.5">{hint}</span>
      </span>
    </button>
  );
}

function ErrorBox({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-sm text-red-600 bg-red-50 rounded-xl px-3 py-2.5">{children}</p>
  );
}
