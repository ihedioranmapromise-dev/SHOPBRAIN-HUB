"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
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

export default function StaffPage() {
  const router = useRouter();
  const [shopId, setShopId] = useState<string | null>(null);
  const [shopName, setShopName] = useState("Shop");
  const [role, setRole] = useState("owner");
  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(true);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteName, setInviteName] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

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

    const { data } = await supabase
      .from("shop_members")
      .select("id, role, display_name, user_id")
      .eq("shop_id", membership.shop_id)
      .order("created_at");

    setMembers((data as Member[]) ?? []);
    setLoading(false);
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function onInvite(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setMsg(null);
    if (!inviteEmail.trim()) {
      setError("Enter the staff email.");
      return;
    }
    // Full email invite needs Supabase invite / magic link — v1 records intent clearly
    setMsg(
      `Noted: ${inviteName.trim() || "Staff"} (${inviteEmail.trim()}). ` +
        "They sign up with that email, then you add them from Settings in the next invite release. " +
        "For now only accounts already on this shop appear below."
    );
    setInviteEmail("");
    setInviteName("");
  }

  const body = (
    <div className="space-y-4">
      {loading && <p className="text-sm text-gray-500">Loading…</p>}
      {!loading && (
        <>
          <div className="rounded-2xl bg-white border border-gray-100 p-4 shadow-sm">
            <p className="text-sm font-semibold text-navy">👥 Team on this shop</p>
            <ul className="mt-3 divide-y divide-gray-100">
              {members.map((m) => (
                <li key={m.id} className="py-2.5 flex justify-between gap-2">
                  <div>
                    <p className="text-sm font-medium text-navy">
                      {m.display_name || "Member"}
                    </p>
                    <p className="text-[11px] text-gray-400 font-mono truncate max-w-[200px]">
                      {m.user_id.slice(0, 8)}…
                    </p>
                  </div>
                  <span className="text-xs font-semibold capitalize text-gold self-center">
                    {m.role}
                  </span>
                </li>
              ))}
              {members.length === 0 && (
                <p className="text-sm text-gray-500 py-2">No members loaded.</p>
              )}
            </ul>
          </div>

          <form
            onSubmit={onInvite}
            className="rounded-2xl bg-white border border-gray-100 p-4 shadow-sm space-y-3"
          >
            <p className="text-sm font-semibold text-navy">Invite staff (desk)</p>
            <p className="text-xs text-gray-500">
              Staff use the same app on laptop for sales. Owner keeps phone control.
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
              className="w-full rounded-xl border border-gray-200 px-3 py-2.5 text-sm"
            />
            {error && (
              <p className="text-sm text-red-600 bg-red-50 rounded-xl px-3 py-2">{error}</p>
            )}
            {msg && (
              <p className="text-sm text-emerald-800 bg-emerald-50 rounded-xl px-3 py-2">{msg}</p>
            )}
            <button
              type="submit"
              className="w-full rounded-xl bg-navy text-white font-semibold py-3 text-sm"
            >
              Save invite note
            </button>
          </form>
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
        <BottomNav />
      </main>

      <div className="hidden md:flex min-h-screen bg-[#E8ECF2]">
        <DeskSidebar shopName={shopName} role={role} />
        <div className="flex-1 flex flex-col min-w-0">
          <header className="h-14 bg-white border-b border-gray-200 flex items-center gap-4 px-8">
            <BackButton />
            <div>
              <h1 className="text-sm font-semibold text-navy">👥 Staff</h1>
              <p className="text-xs text-gray-500">Desk users for this shop</p>
            </div>
          </header>
          <div className="p-8 max-w-lg">{body}</div>
        </div>
      </div>
    </>
  );
}
