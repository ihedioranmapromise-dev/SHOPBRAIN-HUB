"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { BrandMark } from "@/components/BrandMark";
import { BottomNav } from "@/components/BottomNav";
import { BackButton } from "@/components/BackButton";
import { DeskSidebar } from "@/components/DeskSidebar";
import { ShopSwitcher } from "@/components/ShopSwitcher";
import { OperatorGate } from "@/components/OperatorGate";
import { PasswordField } from "@/components/PasswordField";
import { useShop } from "@/lib/shop-context";
import { hashPin } from "@/lib/operator";
import { copyText } from "@/lib/clipboard";
import {
  PERMISSION_LABELS,
  SELLER_PERMISSIONS,
  MANAGER_PERMISSIONS,
  ACCOUNTANT_PERMISSIONS,
  normalizePermissions,
  type Permissions,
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
  const [confirmPassword, setConfirmPassword] = useState("");
  const [perms, setPerms] = useState<Permissions>({ ...SELLER_PERMISSIONS });
  const [edit, setEdit] = useState<StaffRow | null>(null);
  const [editPassword, setEditPassword] = useState("");
  const [editConfirm, setEditConfirm] = useState("");
  const [share, setShare] = useState<{ name: string; text: string; link: string } | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);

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
          ? "Run migrate_v7_staff_operators.sql in Supabase."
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

  function buildShare(staffName: string) {
    const origin =
      typeof window !== "undefined"
        ? window.location.origin
        : "https://shopbrain-hub.vercel.app";
    const link = `${origin}/staff-login?shop=${encodeURIComponent(shopId || "")}&name=${encodeURIComponent(staffName)}`;
    const text = [
      `ShopBrain — ${shopName}`,
      `Name: ${staffName}`,
      `Open this link, choose your name, enter your password:`,
      link,
    ].join("\n");
    return { name: staffName, text, link };
  }

  async function onCopyShare() {
    if (!share) return;
    const ok = await copyText(share.text);
    setCopied(ok);
    if (!ok) setError("Copy failed — select the text in the box");
    else setTimeout(() => setCopied(false), 2000);
  }

  async function createStaff(e: React.FormEvent) {
    e.preventDefault();
    if (!shopId || !isOwner) return;
    if (!name.trim()) {
      setError("Name required");
      return;
    }
    if (!password.trim()) {
      setError("Password required");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match");
      return;
    }
    setSaving(true);
    setError(null);
    setShare(null);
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
          ? "Run migrate_v7_staff_operators.sql in Supabase."
          : err.message
      );
      return;
    }
    const staffName = name.trim();
    setShare(buildShare(staffName));
    setMsg("Created");
    setName("");
    setPassword("");
    setConfirmPassword("");
    setPerms({ ...SELLER_PERMISSIONS });
    await load();
  }

  async function saveEdit() {
    if (!edit) return;
    if (editPassword && editPassword !== editConfirm) {
      setError("Passwords do not match");
      return;
    }
    setSaving(true);
    setError(null);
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
    setMsg("Saved");
    setEdit(null);
    setEditPassword("");
    setEditConfirm("");
    await load();
  }

  async function deactivate(id: string) {
    if (!window.confirm("Remove this staff?")) return;
    const supabase = createClient();
    await supabase.from("shop_staff").update({ active: false }).eq("id", id);
    await load();
  }

  if (!active) {
    return (
      <main className="min-h-screen flex items-center justify-center text-sm text-gray-500">…</main>
    );
  }

  if (!isOwner) {
    return (
      <main className="min-h-screen flex items-center justify-center px-4">
        <p className="text-sm text-navy">No access</p>
      </main>
    );
  }

  const body = (
    <div className="space-y-4 page-shell">
      {loading && <p className="text-sm text-gray-500">…</p>}

      <ul className="space-y-2">
        {list
          .filter((s) => s.active)
          .map((s) => (
            <li key={s.id} className="card-lift px-4 py-3 flex justify-between items-center gap-2">
              <p className="text-sm font-semibold text-navy">{s.display_name}</p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setShare(buildShare(s.display_name))}
                  className="text-xs font-semibold text-navy"
                >
                  Share
                </button>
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

      {share && (
        <div className="card-lift p-4 space-y-2 border border-teal-200">
          <p className="text-sm font-semibold text-navy">Share · {share.name}</p>
          <textarea
            readOnly
            value={share.text}
            rows={6}
            className="w-full rounded-xl border px-3 py-2 text-xs bg-gray-50"
            onFocus={(e) => e.target.select()}
          />
          <p className="text-[11px] text-gray-500 break-all">{share.link}</p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="rounded-xl bg-navy text-white text-xs font-semibold px-3 py-2"
              onClick={onCopyShare}
            >
              {copied ? "Copied" : "Copy"}
            </button>
            <a
              href={`https://wa.me/?text=${encodeURIComponent(share.text)}`}
              target="_blank"
              rel="noreferrer"
              className="rounded-xl border border-navy text-navy text-xs font-semibold px-3 py-2"
            >
              WhatsApp
            </a>
            <button type="button" className="text-xs text-gray-500 px-2" onClick={() => setShare(null)}>
              Close
            </button>
          </div>
        </div>
      )}

      {edit && (
        <div className="card-lift p-4 space-y-3">
          <p className="text-sm font-semibold text-navy">Edit · {edit.display_name}</p>
          <input
            value={edit.display_name}
            onChange={(e) => setEdit({ ...edit, display_name: e.target.value })}
            className="w-full rounded-xl border px-3 py-2 text-sm"
          />
          <PasswordField value={editPassword} onChange={setEditPassword} placeholder="New password (optional)" />
          {editPassword ? (
            <PasswordField value={editConfirm} onChange={setEditConfirm} placeholder="Confirm password" />
          ) : null}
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
                <span className="font-medium">{p.label}</span>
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
          placeholder="Name"
          required
          className="w-full rounded-xl border px-3 py-2.5 text-sm"
        />
        <PasswordField value={password} onChange={setPassword} placeholder="Password" required />
        <PasswordField value={confirmPassword} onChange={setConfirmPassword} placeholder="Confirm password" required />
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
        {msg && !share && <p className="text-sm text-emerald-700">{msg}</p>}
        <button type="submit" disabled={saving} className="w-full rounded-xl bg-navy text-white font-semibold py-3 text-sm">
          {saving ? "…" : "Create"}
        </button>
      </form>
    </div>
  );

  return (
    <OperatorGate>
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
                <p className="text-[10px] text-teal-300 font-semibold">STAFF</p>
                <h1 className="font-semibold text-sm">{shopName}</h1>
              </div>
            </div>
          </div>
        </header>
        <div className="max-w-lg mx-auto px-4 pt-4">{body}</div>
        <BottomNav role={role} />
      </main>
      <div className="hidden md:flex min-h-screen desk-canvas">
        <DeskSidebar shopName={shopName} role={role} />
        <div className="flex-1 flex flex-col min-w-0">
          <header className="h-14 bg-white/80 backdrop-blur border-b flex items-center justify-between px-8">
            <div className="flex items-center gap-4">
              <BackButton />
              <h1 className="text-sm font-semibold text-navy">Staff</h1>
            </div>
            <ShopSwitcher />
          </header>
          <div className="p-8 max-w-lg">{body}</div>
        </div>
      </div>
    </OperatorGate>
  );
}
