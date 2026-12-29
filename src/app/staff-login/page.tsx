"use client";

import { useEffect, useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { BrandMark } from "@/components/BrandMark";
import { PasswordField } from "@/components/PasswordField";
import { OPERATOR_KEY, type OperatorSession } from "@/lib/operator";

type StaffOpt = { id: string; display_name: string };

function StaffLoginInner() {
  const router = useRouter();
  const params = useSearchParams();
  const shopId = params.get("shop") || "";
  const preName = params.get("name") || "";

  const [shopName, setShopName] = useState("");
  const [list, setList] = useState<StaffOpt[]>([]);
  const [staffId, setStaffId] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!shopId) {
      setLoading(false);
      setError("Invalid link — ask owner for a new staff link");
      return;
    }
    (async () => {
      const supabase = createClient();
      const { data: shop } = await supabase.rpc("staff_login_shop", {
        p_shop_id: shopId,
      });
      const row = Array.isArray(shop) ? shop[0] : shop;
      if (row?.name) setShopName(row.name);
      else setError("Shop not found");

      const { data: names } = await supabase.rpc("staff_login_names", {
        p_shop_id: shopId,
      });
      const opts = (names as StaffOpt[]) || [];
      setList(opts);
      if (preName) {
        const match = opts.find(
          (o) => o.display_name.toLowerCase() === preName.toLowerCase()
        );
        if (match) setStaffId(match.id);
      }
      setLoading(false);
    })();
  }, [shopId, preName]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!staffId || !password) {
      setError("Select your name and enter password");
      return;
    }
    setSaving(true);
    setError(null);

    const res = await fetch("/api/staff/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ shopId, staffId, password }),
    });
    const data = await res.json();

    if (!res.ok) {
      setSaving(false);
      setError(data.error || "Login failed");
      return;
    }

    if (data.email && data.password) {
      const supabase = createClient();
      const { error: signErr } = await supabase.auth.signInWithPassword({
        email: data.email,
        password: data.password,
      });
      if (signErr) {
        setSaving(false);
        setError(signErr.message);
        return;
      }
    }

    const session: OperatorSession = {
      shopId,
      staffId: data.staffId || staffId,
      displayName:
        data.displayName ||
        list.find((l) => l.id === staffId)?.display_name ||
        "Staff",
      permissions: data.permissions || undefined,
    };
    localStorage.setItem(OPERATOR_KEY, JSON.stringify(session));
    setSaving(false);
    router.replace("/desk");
    router.refresh();
  }

  return (
    <main className="min-h-screen app-mesh flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm card-lift p-6 space-y-4 page-shell">
        <div className="flex items-center gap-3">
          <BrandMark size="md" />
          <div>
            <p className="text-[10px] text-teal-600 font-semibold tracking-wide">STAFF</p>
            <h1 className="font-bold text-navy text-lg">{shopName || "ShopBrain"}</h1>
          </div>
        </div>

        {loading && <p className="text-sm text-gray-500">…</p>}

        {!loading && (
          <form onSubmit={submit} className="space-y-3">
            <div>
              <label className="text-xs font-semibold text-gray-600">Your name</label>
              <select
                value={staffId}
                onChange={(e) => setStaffId(e.target.value)}
                className="mt-1 w-full rounded-xl border px-3 py-2.5 text-sm bg-white"
                required
              >
                <option value="">Select…</option>
                {list.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.display_name}
                  </option>
                ))}
              </select>
            </div>
            <PasswordField
              value={password}
              onChange={setPassword}
              placeholder="Password"
              required
            />
            {error && <p className="text-sm text-red-600">{error}</p>}
            <button
              type="submit"
              disabled={saving}
              className="w-full rounded-xl bg-navy text-white font-semibold py-3 text-sm"
            >
              {saving ? "…" : "Open desk"}
            </button>
          </form>
        )}
      </div>
    </main>
  );
}

export default function StaffLoginPage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen flex items-center justify-center text-sm text-gray-500">
          …
        </main>
      }
    >
      <StaffLoginInner />
    </Suspense>
  );
}
