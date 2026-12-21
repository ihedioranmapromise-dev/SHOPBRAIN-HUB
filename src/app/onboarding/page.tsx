"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

const TYPES = [
  { value: "fabrics", label: "Fabrics & textiles" },
  { value: "electronics", label: "Electronics" },
  { value: "supermarket", label: "Supermarket / provision" },
  { value: "other", label: "Other high-stock retail" },
] as const;

export default function OnboardingPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [type, setType] = useState<string>("fabrics");
  const [city, setCity] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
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

    const { data: shop, error: shopErr } = await supabase
      .from("shops")
      .insert({
        owner_id: user.id,
        name: name.trim(),
        type,
        city: city.trim() || null,
      })
      .select("id")
      .single();

    if (shopErr || !shop) {
      setLoading(false);
      setError(shopErr?.message ?? "Could not create shop");
      return;
    }

    const { error: memErr } = await supabase.from("shop_members").insert({
      shop_id: shop.id,
      user_id: user.id,
      role: "owner",
      display_name: user.email?.split("@")[0] ?? "Owner",
    });

    setLoading(false);
    if (memErr) {
      setError(memErr.message);
      return;
    }

    router.push("/desk");
    router.refresh();
  }

  return (
    <main className="min-h-screen flex items-center justify-center px-4 bg-[#F7F8FA]">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-sm border border-gray-100 p-8">
        <h1 className="text-xl font-bold text-navy mb-1">Set up your shop</h1>
        <p className="text-sm text-gray-500 mb-6">
          One shop for now. You can add staff later.
        </p>

        <form onSubmit={onSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">
              Shop name
            </label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Prime Gadgets"
              className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-gold"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">
              Type
            </label>
            <select
              value={type}
              onChange={(e) => setType(e.target.value)}
              className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-gold bg-white"
            >
              {TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">
              City / area (optional)
            </label>
            <input
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="e.g. Lagos · Computer Village"
              className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-gold"
            />
          </div>
          {error && (
            <p className="text-sm text-red-600 bg-red-50 rounded-lg px-3 py-2">
              {error}
            </p>
          )}
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-navy text-white font-semibold py-2.5 text-sm disabled:opacity-60"
          >
            {loading ? "Saving…" : "Continue to desk"}
          </button>
        </form>
      </div>
    </main>
  );
}
