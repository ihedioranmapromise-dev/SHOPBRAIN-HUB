"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { BrandMark } from "@/components/BrandMark";
import { BottomNav } from "@/components/BottomNav";
import { BackButton } from "@/components/BackButton";
import { DeskSidebar } from "@/components/DeskSidebar";
import { ShopSwitcher } from "@/components/ShopSwitcher";
import { OperatorGate } from "@/components/OperatorGate";
import { useShop } from "@/lib/shop-context";
import { hashPin } from "@/lib/operator";
import {
  PERMISSION_LABELS,
  SELLER_PERMISSIONS,
  MANAGER_PERMISSIONS,
  ACCOUNTANT_PERMISSIONS,
  normalizePermissions,
  type Permissions,
  type PermissionKey,
} from "@/lib/permissions";

type StaffRow = {
  id: string;
  display_name: string;
  permissions: Permissions;
  active: boolean;
};

export default function StaffPage() {
  const { active, tick } = useShop();
  const shopId = active?.shop_id ?? null;
  const shopName = active?.shop.name ?? "Shop";
  const role = active?.role ?? "owner";
  const isOwner = role === "owner" || !!active?.permissions.manage_team;

  const [list, setList] = useState<StaffRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [perms, setPerms] = useState<Permissions>({ ...SELLER_PERMISSIONS });
  const [edit, setEdit] = useState<StaffRow | null>(null);
  const [editPassword, setEditPassword] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function load() {
    if (!shopId) return;
    setLoading(true);
    const supabase = createClient();
    const { data, error: err } = await supabase
      .from("shop_staff")
      .select("id, display_name, permissions, active")
      .eq("shop_id", shopId)
      .order("display_name");
    if (err) {
      setError(
        err.message.includes("shop_staff")
          ? "Run migrate_v7_staff_operators.sql in Supabase SQL Editor first."
          : err.message
      );
      setList([]);
    } else {
      setList(
        (data ?? []).map((s) => ({
          id: s.id,
          display_name: s.display_name,
          active: s.active,
          permissions: normalizePermissions("staff", s.permissions as Partial<Permissions>),
        }))
      );
      setError(null);
    }
    setLoading(false);
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shopId, tick]);

  async function createStaff(e: React.FormEvent) {
    e.preventDefault();
    if (!shopId || !isOwner) return;
    if (!name.trim() || !password.trim()) {
      setError("Name and password required");
      return;
    }
    setSaving(true);
    setError(null);
    const supabase = createClient();
    const { error: err } = await supabase.from("shop_staff").insert({
      shop_id: shopId,
      display_name: name.trim(),
      pin_hash: hashPin(password),
      permissions: perms,
      active: true,
    });
    setSaving(false);
    if (err) {
      setError(
        err.message.includes("shop_staff")
          ? "Run migrate_v7_staff_operators.sql in Supabase SQL Editor."
          : err.message
      );
      return;
    }
    setMsg(`${name.trim()} can open desk with their password`);
    setName("");
    setPassword("");
    setPerms({ ...SELLER_PERMISSIONS });
    await load();
  }

  async function saveEdit() {
    if (!edit) return;
    setSaving(true);
    const supabase = createClient();
    const patch: Record<string, unknown> = {
      display_name: edit.display_name,
      permissions: edit.permissions,
      updated_at: new Date().toISOString(),
    };
    if (editPassword.trim()) patch.pin_hash = hashPin(editPassword);
    const { error: err } = await supabase.from("shop_staff").update(patch).eq("id", edit.id);
    setSaving(false);
    if (err) {
      setError(err.message);
      return;
    }
    setMsg("Updated " + edit.display_name);
    setEdit(null);
    setEditPassword("");
    await load();
  }

  async function deactivate(id: string) {
    if (!confirm("Remove this staff from the desk list?")) return;
    const supabase = createClient();
    await supabase.from("shop_staff").update({ active: false }).eq("id", id);
    await load();
  }

  if (!active) {
    return (
      <main className="min-h-screen flex items-center justify-center text-sm text-gray-500">Opening…</main>
    );
  }

  if (!isOwner) {
    return (
      <main className="min-h-screen flex items-center justify-center px-4">
        <p className="text-sm text-navy">Only owner manages staff.</p>
      </main>
    );
  }

  const body = (
    <div className="space-y-4 page-shell">
      <p className="text-xs text-gray-500">
        Each person gets a <strong>name + password</strong> (no email). Sales show who was at the desk.
        This shop’s staff list is separate from other locations.
      </p>

      {loading && <p className="text-sm text-gray-500">Loading…</p>}

      <ul className="space-y-2">
        {list
          .filter((s) => s.active)
          .map((s) => (
            <li key={s.id} className="card-lift px-4 py-3 flex justify-between items-center gap-2">
              <div>
                <p className="text-sm font-semibold text-navy">{s.display_name}</p>
                <p className="text-[11px] text-gray-400">Name + password login</p>
              </div>
              <div className="flex gap-2">
                <button type="button" onClick={() => setEdit(s)} className="text-xs font-semibold text-navy">
                  Edit
                </button>
                <button type="button" onClick={() => deactivate(s.id)} className="text-xs text-red-600">
                  Remove
                </button>
              </div>
            </li>
          ))}
      </ul>

      {edit && (
        <div className="card-lift p-4 space-y-3 border-gold/30">
          <p className="text-sm font-semibold text-navy">Edit · {edit.display_name}</p>
          <input
            value={edit.display_name}
            onChange={(e) => setEdit({ ...edit, display_name: e.target.value })}
            className="w-full rounded-xl border px-3 py-2 text-sm"
            placeholder="Name"
          />
          <input
            type="password"
            value={editPassword}
            onChange={(e) => setEditPassword(e.target.value)}
            className="w-full rounded-xl border px-3 py-2 text-sm"
            placeholder="New password (leave blank to keep)"
          />
          <div className="space-y-2 max-h-48 overflow-y-auto">
            {PERMISSION_LABELS.map((p) => (
              <label key={p.key} className="flex gap-2 text-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={!!edit.permissions[p.key]}
                  onChange={() =>
                    setEdit({
                      ...edit,
                      permissions: { ...edit.permissions, [p.key]: !edit.permissions[p.key] },
                    })
                  }
                />
                <span>
                  <span className="font-medium">{p.label}</span>
                  <span className="block text-[11px] text-gray-500">{p.hint}</span>
                </span>
              </label>
            ))}
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={() => setEdit(null)} className="flex-1 rounded-xl border py-2 text-sm">
              Cancel
            </button>
            <button type="button" disabled={saving} onClick={saveEdit} className="flex-[2] rounded-xl bg-navy text-white py-2 text-sm font-semibold">
              Save
            </button>
          </div>
        </div>
      )}

      <form onSubmit={createStaff} className="card-lift p-4 space-y-3">
        <p className="text-sm font-semibold text-navy">Add staff</p>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Name e.g. Chinedu"
          required
          className="w-full rounded-xl border px-3 py-2.5 text-sm"
        />
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Simple password"
          required
          className="w-full rounded-xl border px-3 py-2.5 text-sm"
        />
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => setPerms({ ...SELLER_PERMISSIONS })} className="text-[11px] px-2 py-1 rounded-lg bg-gray-100">
            Seller
          </button>
          <button type="button" onClick={() => setPerms({ ...MANAGER_PERMISSIONS })} className="text-[11px] px-2 py-1 rounded-lg bg-gray-100">
            Manager
          </button>
          <button type="button" onClick={() => setPerms({ ...ACCOUNTANT_PERMISSIONS })} className="text-[11px] px-2 py-1 rounded-lg bg-gray-100">
            Accountant
          </button>
        </div>
        <div className="space-y-2 max-h-40 overflow-y-auto border rounded-xl p-3">
          {PERMISSION_LABELS.map((p) => (
            <label key={p.key} className="flex gap-2 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={!!perms[p.key]}
                onChange={() => setPerms({ ...perms, [p.key]: !perms[p.key] })}
              />
              <span className="font-medium text-navy">{p.label}</span>
            </label>
          ))}
        </div>
        {error && <p className="text-sm text-red-600">{error}</p>}
        {msg && <p className="text-sm text-emerald-700">{msg}</p>}
        <button type="submit" disabled={saving} className="w-full rounded-xl bg-navy text-white font-semibold py-3 text-sm">
          {saving ? "Saving…" : "Create staff"}
        </button>
      </form>
    </div>
  );

  return (
    <OperatorGate>
      <main className="md:hidden min-h-screen app-mesh pb-24">
        <header className="bg-navy text-white px-4 py-3">
          <div className="max-w-lg mx-auto">
            <div className="flex justify-between"><BackButton light /><ShopSwitcher light /></div>
            <div className="flex items-center gap-2 mt-2">
              <BrandMark size="sm" />
              <div>
                <p className="text-[10px] text-gold font-semibold">👥 STAFF</p>
                <h1 className="font-semibold text-sm">{shopName}</h1>
              </div>
            </div>
          </div>
        </header>
        <div className="max-w-lg mx-auto px-4 pt-4">{body}</div>
        <BottomNav role={role} />
      </main>
      <div className="hidden md:flex min-h-screen bg-[#E8ECF2]">
        <DeskSidebar shopName={shopName} role={role} />
        <div className="flex-1 flex flex-col min-w-0">
          <header className="h-14 bg-white border-b flex items-center justify-between px-8">
            <div className="flex items-center gap-4">
              <BackButton />
              <div>
                <h1 className="text-sm font-semibold text-navy">👥 Staff</h1>
                <p className="text-xs text-gray-500">Name + password · this location only</p>
              </div>
            </div>
            <ShopSwitcher />
          </header>
          <div className="p-8 max-w-lg">{body}</div>
        </div>
      </div>
    </OperatorGate>
  );
}
