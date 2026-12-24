"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { BrandMark } from "@/components/BrandMark";
import { BottomNav } from "@/components/BottomNav";
import { BackButton } from "@/components/BackButton";

export default function SettingsPage() {
  const router = useRouter();
  const [shop, setShop] = useState<{
    id: string;
    name: string;
    type: string;
    city: string | null;
  } | null>(null);
  const [name, setName] = useState("");
  const [type, setType] = useState("fabrics");
  const [city, setCity] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        router.push("/login");
        return;
      }
      const { data } = await supabase
        .from("shop_members")
        .select("shops(id, name, type, city)")
        .eq("user_id", user.id)
        .limit(1)
        .maybeSingle();
      const s = data?.shops as unknown as typeof shop;
      if (!s) {
        router.push("/onboarding");
        return;
      }
      setShop(s);
      setName(s.name);
      setType(s.type);
      setCity(s.city ?? "");
      setLoading(false);
    })();
  }, [router]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!shop) return;
    setError(null);
    setMsg(null);
    const supabase = createClient();
    const { error: err } = await supabase
      .from("shops")
      .update({
        name: name.trim(),
        type,
        city: city.trim() || null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", shop.id);
    if (err) setError(err.message);
    else setMsg("Saved");
  }

  async function logout() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  if (loading) {
    return (
      <main className="min-h-screen flex items-center justify-center text-sm text-gray-500">
        Loading…
      </main>
    );
  }

  return (
    <main className="min-h-screen app-mesh pb-24">
      <header className="bg-navy text-white px-4 py-3">
        <div className="max-w-lg mx-auto">
          <BackButton light />
          <div className="flex items-center gap-2 mt-2">
            <BrandMark size="sm" />
            <div>
              <p className="text-[10px] text-gold font-semibold">⚙️ SETTINGS</p>
              <h1 className="font-semibold text-sm">Shop profile</h1>
            </div>
          </div>
        </div>
      </header>
      <div className="max-w-lg mx-auto px-4 py-6">
        <form
          onSubmit={save}
          className="bg-white/90 rounded-2xl border border-white p-6 space-y-4 shadow-sm"
        >
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1.5">Shop name</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-xl border border-gray-200 px-3 py-3 text-sm"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1.5">Type</label>
            <select
              value={type}
              onChange={(e) => setType(e.target.value)}
              className="w-full rounded-xl border border-gray-200 px-3 py-3 text-sm bg-white"
            >
              <option value="fabrics">Fabrics</option>
              <option value="electronics">Electronics</option>
              <option value="supermarket">Supermarket</option>
              <option value="other">Other</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1.5">City</label>
            <input
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="w-full rounded-xl border border-gray-200 px-3 py-3 text-sm"
            />
          </div>
          {error && <p className="text-sm text-red-600">{error}</p>}
          {msg && <p className="text-sm text-emerald-700">{msg}</p>}
          <button
            type="submit"
            className="w-full rounded-xl bg-navy text-white font-semibold py-3 text-sm"
          >
            Save
          </button>
        </form>
        <button onClick={logout} className="mt-6 w-full text-sm text-red-600 py-2 font-medium">
          Log out
        </button>
      </div>
      <BottomNav />
    </main>
  );
}
