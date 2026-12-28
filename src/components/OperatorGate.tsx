"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useShop } from "@/lib/shop-context";
import { useOperator } from "@/lib/operator-context";
import { SELLER_PERMISSIONS, normalizePermissions, type Permissions } from "@/lib/permissions";
import { BrandMark } from "@/components/BrandMark";

type StaffRow = {
  id: string;
  display_name: string;
  permissions: Permissions;
};

/** Desk: who is working — name + simple password */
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

  // Owner role can always continue after picking who is at the desk
  if (operator && operator.shopId === active.shop_id) {
    return <>{children}</>;
  }

  async function onStaffSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!selected) {
      setError("Pick your name");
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
        <div className="text-center">
          <p className="text-sm font-semibold text-navy">Who is at the desk?</p>
          <p className="text-xs text-gray-500 mt-1">
            {active.shop.name} — separate login so sales show your name
          </p>
        </div>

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
          <p className="text-xs text-center text-gray-400">Loading staff…</p>
        ) : staff.length > 0 ? (
          <form onSubmit={onStaffSubmit} className="space-y-3">
            <p className="text-[11px] font-semibold text-gray-500 uppercase">Staff</p>
            <select
              value={selected}
              onChange={(e) => setSelected(e.target.value)}
              className="w-full rounded-xl border px-3 py-2.5 text-sm bg-white"
            >
              <option value="">Select name</option>
              {staff.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.display_name}
                </option>
              ))}
            </select>
            <input
              type="password"
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              placeholder="Your password"
              className="w-full rounded-xl border px-3 py-2.5 text-sm"
            />
            {error && <p className="text-sm text-red-600">{error}</p>}
            <button
              type="submit"
              className="w-full rounded-xl border-2 border-navy text-navy font-semibold py-3 text-sm hover:bg-navy hover:text-white transition"
            >
              Open my desk
            </button>
          </form>
        ) : (
          active.role === "owner" && (
            <p className="text-xs text-center text-gray-500">
              No staff yet — add names + passwords under Staff.
            </p>
          )
        )}
      </div>
    </div>
  );
}
