"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useShop } from "@/lib/shop-context";
import { useOperator } from "@/lib/operator-context";
import { normalizePermissions, type Permissions } from "@/lib/permissions";
import { BrandMark } from "@/components/BrandMark";
import { PasswordField } from "@/components/PasswordField";

type StaffRow = {
  id: string;
  display_name: string;
  permissions: Permissions;
};

export function OperatorGate({ children }: { children: React.ReactNode }) {
  const { active } = useShop();
  const { operator, ready, signInAsOwner, signInStaff } = useOperator();
  const [staff, setStaff] = useState<StaffRow[]>([]);
  const [selected, setSelected] = useState<string>("");
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!active) return;
    (async () => {
      const supabase = createClient();
      const { data } = await supabase
        .from("shop_staff")
        .select("id, display_name, permissions")
        .eq("shop_id", active.shop_id)
        .eq("active", true)
        .order("display_name");
      setStaff(
        (data ?? []).map((s) => ({
          id: s.id,
          display_name: s.display_name,
          permissions: normalizePermissions("staff", s.permissions as Partial<Permissions>),
        }))
      );
      setLoading(false);
    })();
  }, [active?.shop_id]);

  if (!ready || !active) return <>{children}</>;
  if (operator && operator.shopId === active.shop_id) return <>{children}</>;

  async function onStaffSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!selected) {
      setError("Select name");
      return;
    }
    const row = staff.find((s) => s.id === selected);
    if (!row) return;
    const err = await signInStaff(row.id, row.display_name, pin, row.permissions);
    if (err) setError(err);
  }

  return (
    <div className="min-h-screen app-mesh flex items-center justify-center px-4 page-shell">
      <div className="w-full max-w-sm card-lift p-6 space-y-4 animate-in">
        <div className="flex justify-center">
          <BrandMark size="md" />
        </div>
        <p className="text-sm font-semibold text-navy text-center">{active.shop.name}</p>

        {active.role === "owner" && (
          <button
            type="button"
            onClick={signInAsOwner}
            className="w-full rounded-xl bg-navy text-white font-semibold py-3 text-sm transition hover:bg-navy-dark"
          >
            Continue as Owner
          </button>
        )}

        {loading ? (
          <p className="text-xs text-center text-gray-400">…</p>
        ) : staff.length > 0 ? (
          <form onSubmit={onStaffSubmit} className="space-y-3">
            <select
              value={selected}
              onChange={(e) => setSelected(e.target.value)}
              className="w-full rounded-xl border px-3 py-2.5 text-sm bg-white"
            >
              <option value="">Name</option>
              {staff.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.display_name}
                </option>
              ))}
            </select>
            <PasswordField
              value={pin}
              onChange={setPin}
              placeholder="Password"
              required
              autoComplete="current-password"
            />
            {error && <p className="text-sm text-red-600">{error}</p>}
            <button
              type="submit"
              className="w-full rounded-xl border-2 border-navy text-navy font-semibold py-3 text-sm hover:bg-navy hover:text-white transition"
            >
              Open desk
            </button>
          </form>
        ) : null}
      </div>
    </div>
  );
}
