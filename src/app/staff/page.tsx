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
import { useShop } from "@/lib/shop-context";
import {
  PERMISSION_LABELS,
  SELLER_PERMISSIONS,
  MANAGER_PERMISSIONS,
  ACCOUNTANT_PERMISSIONS,
  normalizePermissions,
  type Permissions,
  type PermissionKey,
} from "@/lib/permissions";

type Member = {
  id: string;
  role: string;
  display_name: string | null;
  user_id: string;
  permissions: Permissions;
};

type Invite = {
  id: string;
  email: string;
  display_name: string | null;
  token: string;
  status: string;
  created_at: string;
};

function randomToken() {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID().replace(/-/g, "");
  }
  return `${Date.now()}${Math.random().toString(36).slice(2, 10)}`;
}

export default function StaffPage() {
  const router = useRouter();
  const { active, tick, refresh: refreshShop } = useShop();
  const shopId = active?.shop_id ?? null;
  const shopName = active?.shop.name ?? "Shop";
  const role = active?.role ?? "owner";

  const [members, setMembers] = useState<Member[]>([]);
  const [invites, setInvites] = useState<Invite[]>([]);
  const [loading, setLoading] = useState(true);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteName, setInviteName] = useState("");
  const [invitePerms, setInvitePerms] = useState<Permissions>({ ...SELLER_PERMISSIONS });
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [lastLink, setLastLink] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [editMember, setEditMember] = useState<Member | null>(null);

  const isOwner =
    role === "owner" || !!active?.permissions.manage_team;

  async function load() {
    if (!shopId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const supabase = createClient();

    const { data } = await supabase
      .from("shop_members")
      .select("id, role, display_name, user_id, permissions")
      .eq("shop_id", shopId)
      .order("created_at");

    setMembers(
      (data ?? []).map((m) => ({
        id: m.id,
        role: m.role,
        display_name: m.display_name,
        user_id: m.user_id,
        permissions: normalizePermissions(m.role, m.permissions as Partial<Permissions>),
      }))
    );

    const { data: inv } = await supabase
      .from("shop_invites")
      .select("id, email, display_name, token, status, created_at")
      .eq("shop_id", shopId)
      .order("created_at", { ascending: false });

    setInvites((inv as Invite[]) ?? []);
    setLoading(false);
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shopId, tick]);

  async function onInvite(e: React.FormEvent) {
    e.preventDefault();
    if (!shopId || !isOwner) return;
    setError(null);
    setMsg(null);
    setLastLink(null);
    const email = inviteEmail.trim().toLowerCase();
    if (!email) {
      setError("Enter the staff email.");
      return;
    }
    if (!inviteName.trim()) {
      setError("Enter their real name.");
      return;
    }
    setSaving(true);
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    const token = randomToken();

    // Store permissions in display pipeline via token row — add permissions col if missing use note in email field path
    const { error: err } = await supabase.from("shop_invites").insert({
      shop_id: shopId,
      email,
      display_name: inviteName.trim(),
      token,
      status: "pending",
      created_by: user?.id ?? null,
    });

    setSaving(false);
    if (err) {
      setError(
        err.message.includes("shop_invites") || err.message.includes("does not exist")
          ? "Run migrate_v2_staff_invites.sql in Supabase, then try again."
          : err.message
      );
      return;
    }

    // Save intended permissions on localStorage keyed by token for join page (until invites.permissions column)
    try {
      localStorage.setItem(
        `shopbrain_invite_perms_${token}`,
        JSON.stringify(invitePerms)
      );
    } catch {
      /* ignore */
    }

    const link = `${window.location.origin}/join?token=${token}`;
    setLastLink(link);
    setMsg(`Invite for ${inviteName.trim()} created. Send the link on WhatsApp.`);
    setInviteEmail("");
    setInviteName("");
    await load();
  }

  async function saveMemberAccess() {
    if (!editMember || editMember.role === "owner") return;
    setSaving(true);
    const supabase = createClient();
    const { error: err } = await supabase
      .from("shop_members")
      .update({
        display_name: editMember.display_name,
        permissions: editMember.permissions,
      })
      .eq("id", editMember.id);
    setSaving(false);
    if (err) {
      setError(
        err.message.includes("permissions")
          ? "Run migrate_v3_multishop_permissions.sql in Supabase, then retry."
          : err.message
      );
      return;
    }
    setMsg("Access updated for " + (editMember.display_name || "staff"));
    setEditMember(null);
    await load();
    await refreshShop();
  }

  async function revoke(id: string) {
    const supabase = createClient();
    await supabase.from("shop_invites").update({ status: "revoked" }).eq("id", id);
    await load();
  }

  async function removeMember(id: string, memberRole: string) {
    if (memberRole === "owner") return;
    if (!confirm("Remove this person from this location?")) return;
    const supabase = createClient();
    await supabase.from("shop_members").delete().eq("id", id);
    await load();
    await refreshShop();
  }

  function toggleInvitePerm(key: PermissionKey) {
    setInvitePerms((p) => ({ ...p, [key]: !p[key] }));
  }

  function applyTemplate(t: "seller" | "manager" | "accountant") {
    if (t === "seller") setInvitePerms({ ...SELLER_PERMISSIONS });
    if (t === "manager") setInvitePerms({ ...MANAGER_PERMISSIONS });
    if (t === "accountant") setInvitePerms({ ...ACCOUNTANT_PERMISSIONS });
  }

  if (!active) {
    return (
      <main className="min-h-screen flex items-center justify-center text-sm text-gray-500">
        Loading…
      </main>
    );
  }

  if (!isOwner) {
    return (
      <main className="min-h-screen app-mesh flex items-center justify-center px-4">
        <div className="max-w-sm bg-white rounded-2xl p-6 text-center">
          <p className="text-sm font-semibold text-navy">No access</p>
          <p className="text-xs text-gray-500 mt-2">Only owners/managers can manage team.</p>
          <Link href="/desk" className="text-sm font-semibold text-navy underline mt-4 inline-block">
            Desk
          </Link>
        </div>
      </main>
    );
  }

  const body = (
    <div className="space-y-4">
      {loading && <p className="text-sm text-gray-500">Loading team…</p>}
      {!loading && (
        <>
          <div className="rounded-2xl bg-white border border-gray-100 p-4 shadow-sm">
            <p className="text-sm font-semibold text-navy">👥 Team · {shopName}</p>
            <ul className="mt-3 divide-y divide-gray-100">
              {members.map((m) => (
                <li key={m.id} className="py-2.5 flex justify-between gap-2 items-start">
                  <div>
                    <p className="text-sm font-medium text-navy">
                      {m.display_name || (m.role === "owner" ? "Owner" : "Staff")}
                    </p>
                    <p className="text-[11px] text-gray-400 capitalize">{m.role}</p>
                  </div>
                  <div className="flex gap-2 shrink-0">
                    {m.role !== "owner" && (
                      <>
                        <button
                          type="button"
                          onClick={() => setEditMember(m)}
                          className="text-[11px] font-semibold text-navy"
                        >
                          Access
                        </button>
                        <button
                          type="button"
                          onClick={() => removeMember(m.id, m.role)}
                          className="text-[11px] text-red-600"
                        >
                          Remove
                        </button>
                      </>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </div>

          {editMember && (
            <div className="rounded-2xl bg-white border border-gold/30 p-4 shadow-sm space-y-3">
              <p className="text-sm font-semibold text-navy">
                Access · {editMember.display_name}
              </p>
              <input
                value={editMember.display_name || ""}
                onChange={(e) =>
                  setEditMember({ ...editMember, display_name: e.target.value })
                }
                placeholder="Real name"
                className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm"
              />
              <div className="space-y-2">
                {PERMISSION_LABELS.map((p) => (
                  <label
                    key={p.key}
                    className="flex items-start gap-2 text-sm cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={!!editMember.permissions[p.key]}
                      onChange={() =>
                        setEditMember({
                          ...editMember,
                          permissions: {
                            ...editMember.permissions,
                            [p.key]: !editMember.permissions[p.key],
                          },
                        })
                      }
                      className="mt-1"
                    />
                    <span>
                      <span className="font-medium text-navy">{p.label}</span>
                      <span className="block text-[11px] text-gray-500">{p.hint}</span>
                    </span>
                  </label>
                ))}
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setEditMember(null)}
                  className="flex-1 rounded-xl border py-2 text-sm"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={saveMemberAccess}
                  className="flex-[2] rounded-xl bg-navy text-white font-semibold py-2 text-sm"
                >
                  Save access
                </button>
              </div>
            </div>
          )}

          <form
            onSubmit={onInvite}
            className="rounded-2xl bg-white border border-gray-100 p-4 shadow-sm space-y-3"
          >
            <p className="text-sm font-semibold text-navy">Invite with real name</p>
            <input
              value={inviteName}
              onChange={(e) => setInviteName(e.target.value)}
              placeholder="Real name e.g. Adaobi Okeke"
              required
              className="w-full rounded-xl border border-gray-200 px-3 py-2.5 text-sm"
            />
            <input
              type="email"
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              placeholder="Email"
              required
              className="w-full rounded-xl border border-gray-200 px-3 py-2.5 text-sm"
            />
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => applyTemplate("seller")} className="text-[11px] px-2 py-1 rounded-lg bg-gray-100">
                Template: Seller
              </button>
              <button type="button" onClick={() => applyTemplate("manager")} className="text-[11px] px-2 py-1 rounded-lg bg-gray-100">
                Manager
              </button>
              <button type="button" onClick={() => applyTemplate("accountant")} className="text-[11px] px-2 py-1 rounded-lg bg-gray-100">
                Accountant
              </button>
            </div>
            <div className="space-y-2 max-h-48 overflow-y-auto border border-gray-100 rounded-xl p-3">
              {PERMISSION_LABELS.map((p) => (
                <label key={p.key} className="flex items-start gap-2 text-sm cursor-pointer">
                  <input
                    type="checkbox"
                    checked={!!invitePerms[p.key]}
                    onChange={() => toggleInvitePerm(p.key)}
                    className="mt-1"
                  />
                  <span>
                    <span className="font-medium text-navy">{p.label}</span>
                    <span className="block text-[11px] text-gray-500">{p.hint}</span>
                  </span>
                </label>
              ))}
            </div>
            {error && (
              <p className="text-sm text-red-600 bg-red-50 rounded-xl px-3 py-2">{error}</p>
            )}
            {msg && (
              <p className="text-sm text-emerald-800 bg-emerald-50 rounded-xl px-3 py-2">{msg}</p>
            )}
            {lastLink && (
              <div className="rounded-xl bg-navy/5 border border-navy/10 p-3">
                <p className="text-[11px] text-gray-500 mb-1">Invite link</p>
                <p className="text-xs text-navy break-all font-medium">{lastLink}</p>
                <button
                  type="button"
                  className="mt-2 text-xs font-semibold text-navy underline"
                  onClick={() => navigator.clipboard?.writeText(lastLink)}
                >
                  Copy link
                </button>
              </div>
            )}
            <button
              type="submit"
              disabled={saving}
              className="w-full rounded-xl bg-navy text-white font-semibold py-3 text-sm disabled:opacity-60"
            >
              {saving ? "Creating…" : "Create invite link"}
            </button>
          </form>

          {invites.length > 0 && (
            <div className="rounded-2xl bg-white border border-gray-100 p-4 shadow-sm">
              <p className="text-sm font-semibold text-navy mb-2">Invites</p>
              <ul className="space-y-2">
                {invites.map((i) => (
                  <li key={i.id} className="text-sm flex justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-medium text-navy truncate">
                        {i.display_name || i.email}
                      </p>
                      <p className="text-[11px] text-gray-500">{i.email}</p>
                      <p className="text-[11px] capitalize text-gray-400">{i.status}</p>
                    </div>
                    {i.status === "pending" && (
                      <button
                        type="button"
                        onClick={() => revoke(i.id)}
                        className="text-[11px] text-red-600"
                      >
                        Revoke
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
    </div>
  );

  return (
    <>
      <main className="md:hidden min-h-screen app-mesh pb-24">
        <header className="bg-navy text-white px-4 py-3">
          <div className="max-w-lg mx-auto">
            <div className="flex justify-between items-center">
              <BackButton light />
              <ShopSwitcher light />
            </div>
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
          <header className="h-14 bg-white border-b border-gray-200 flex items-center justify-between px-8">
            <div className="flex items-center gap-4">
              <BackButton />
              <div>
                <h1 className="text-sm font-semibold text-navy">👥 Staff</h1>
                <p className="text-xs text-gray-500">Names · access · invites</p>
              </div>
            </div>
            <ShopSwitcher />
          </header>
          <div className="p-8 max-w-lg">{body}</div>
        </div>
      </div>
    </>
  );
}
