"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { BrandMark } from "@/components/BrandMark";
import { BottomNav } from "@/components/BottomNav";
import { BackButton } from "@/components/BackButton";
import { DeskSidebar } from "@/components/DeskSidebar";

type Member = {
  id: string;
  role: string;
  display_name: string | null;
  user_id: string;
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
  const [shopId, setShopId] = useState<string | null>(null);
  const [shopName, setShopName] = useState("Shop");
  const [role, setRole] = useState("owner");
  const [members, setMembers] = useState<Member[]>([]);
  const [invites, setInvites] = useState<Invite[]>([]);
  const [loading, setLoading] = useState(true);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteName, setInviteName] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [lastLink, setLastLink] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const isOwner = role === "owner";

  async function load() {
    setLoading(true);
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      router.push("/login");
      return;
    }

    const { data: membership } = await supabase
      .from("shop_members")
      .select("shop_id, role, shops(name)")
      .eq("user_id", user.id)
      .limit(1)
      .maybeSingle();

    if (!membership) {
      router.push("/onboarding");
      return;
    }

    setShopId(membership.shop_id);
    setRole(membership.role);
    setShopName((membership.shops as unknown as { name: string }).name);

    if (membership.role !== "owner") {
      setLoading(false);
      return;
    }

    const { data } = await supabase
      .from("shop_members")
      .select("id, role, display_name, user_id")
      .eq("shop_id", membership.shop_id)
      .order("created_at");

    setMembers((data as Member[]) ?? []);

    const { data: inv } = await supabase
      .from("shop_invites")
      .select("id, email, display_name, token, status, created_at")
      .eq("shop_id", membership.shop_id)
      .order("created_at", { ascending: false });

    setInvites((inv as Invite[]) ?? []);
    setLoading(false);
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
    setSaving(true);
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    const token = randomToken();

    const { error: err } = await supabase.from("shop_invites").insert({
      shop_id: shopId,
      email,
      display_name: inviteName.trim() || null,
      token,
      status: "pending",
      created_by: user?.id ?? null,
    });

    setSaving(false);
    if (err) {
      setError(
        err.message.includes("shop_invites") || err.message.includes("does not exist")
          ? "Run supabase/migrate_v2_staff_invites.sql in Supabase SQL Editor, then try again."
          : err.message
      );
      return;
    }

    const link = `${window.location.origin}/join?token=${token}`;
    setLastLink(link);
    setMsg(`Invite created for ${email}. Send them this link (WhatsApp is fine).`);
    setInviteEmail("");
    setInviteName("");
    await load();
  }

  async function revoke(id: string) {
    const supabase = createClient();
    await supabase.from("shop_invites").update({ status: "revoked" }).eq("id", id);
    await load();
  }

  if (!loading && !isOwner) {
    return (
      <main className="min-h-screen app-mesh flex items-center justify-center px-4">
        <div className="max-w-sm bg-white rounded-2xl p-6 text-center">
          <p className="text-sm font-semibold text-navy">Owner only</p>
          <p className="text-xs text-gray-500 mt-2">Only the owner manages staff.</p>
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
            <p className="text-sm font-semibold text-navy">👥 Team on this shop</p>
            <ul className="mt-3 divide-y divide-gray-100">
              {members.map((m) => (
                <li key={m.id} className="py-2.5 flex justify-between gap-2">
                  <div>
                    <p className="text-sm font-medium text-navy">
                      {m.display_name || (m.role === "owner" ? "Owner" : "Staff")}
                    </p>
                  </div>
                  <span className="text-xs font-semibold capitalize text-gold self-center">
                    {m.role}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <form
            onSubmit={onInvite}
            className="rounded-2xl bg-white border border-gray-100 p-4 shadow-sm space-y-3"
          >
            <p className="text-sm font-semibold text-navy">Invite staff</p>
            <p className="text-xs text-gray-500">
              They open the link, create an account (or log in), and join as staff — Sales & Stock
              only, no owner phone or Approve the day.
            </p>
            <input
              value={inviteName}
              onChange={(e) => setInviteName(e.target.value)}
              placeholder="Display name"
              className="w-full rounded-xl border border-gray-200 px-3 py-2.5 text-sm"
            />
            <input
              type="email"
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              placeholder="Staff email"
              required
              className="w-full rounded-xl border border-gray-200 px-3 py-2.5 text-sm"
            />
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
                  <li key={i.id} className="text-sm flex justify-between gap-2 items-start">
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
                        className="text-[11px] text-red-600 shrink-0"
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
            <BackButton light />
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
          <header className="h-14 bg-white border-b border-gray-200 flex items-center gap-4 px-8">
            <BackButton />
            <div>
              <h1 className="text-sm font-semibold text-navy">👥 Staff</h1>
              <p className="text-xs text-gray-500">Invite desk users · team list</p>
            </div>
          </header>
          <div className="p-8 max-w-lg">{body}</div>
        </div>
      </div>
    </>
  );
}
