"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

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
    <main className="min-h-screen bg-[#F7F8FA]">
      <header className="bg-navy text-white px-4 py-4">
        <div className="max-w-lg mx-auto flex justify-between items-center">
          <h1 className="font-semibold">Shop settings</h1>
          <Link href="/desk" className="text-sm text-gray-300">
            Desk
          </Link>
        </div>
      </header>
      <div className="max-w-lg mx-auto px-4 py-8">
        <form onSubmit={save} className="bg-white rounded-2xl border border-gray-100 p-6 space-y-4">
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">
              Shop name
            </label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">
              Type
            </label>
            <select
              value={type}
              onChange={(e) => setType(e.target.value)}
              className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm bg-white"
            >
              <option value="fabrics">Fabrics</option>
              <option value="electronics">Electronics</option>
              <option value="supermarket">Supermarket</option>
              <option value="other">Other</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">
              City
            </label>
            <input
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm"
            />
          </div>
          {error && (
            <p className="text-sm text-red-600">{error}</p>
          )}
          {msg && <p className="text-sm text-green-700">{msg}</p>}
          <button
            type="submit"
            className="w-full rounded-lg bg-navy text-white font-semibold py-2.5 text-sm"
          >
            Save
          </button>
        </form>
        <button
          onClick={logout}
          className="mt-6 w-full text-sm text-red-600 py-2"
        >
          Log out
        </button>
      </div>
    </main>
  );
}
