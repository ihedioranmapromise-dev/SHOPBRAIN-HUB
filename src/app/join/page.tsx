"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { BrandMark } from "@/components/BrandMark";
import { SELLER_PERMISSIONS, type Permissions } from "@/lib/permissions";

export default function JoinPage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen flex items-center justify-center text-sm text-gray-500">
          Loading invite…
        </main>
      }
    >
      <JoinInner />
    </Suspense>
  );
}

function JoinInner() {
  const router = useRouter();
  const params = useSearchParams();
  const token = params.get("token") || "";

  const [status, setStatus] = useState<"loading" | "need-auth" | "ready" | "done" | "error">(
    "loading"
  );
  const [message, setMessage] = useState("");
  const [shopName, setShopName] = useState("");
  const [inviteEmail, setInviteEmail] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [working, setWorking] = useState(false);

  useEffect(() => {
    if (!token) {
      setStatus("error");
      setMessage("Invalid invite link.");
      return;
    }
    (async () => {
      const supabase = createClient();
      const { data: invite, error } = await supabase
        .from("shop_invites")
        .select("id, email, display_name, status, shop_id, shops(name)")
        .eq("token", token)
        .maybeSingle();

      if (error || !invite) {
        setStatus("error");
        setMessage(
          error?.message?.includes("shop_invites")
            ? "Invites table missing — owner must run migrate_v2_staff_invites.sql."
            : "Invite not found or expired."
        );
        return;
      }
      if (invite.status !== "pending") {
        setStatus("error");
        setMessage("This invite was already used or revoked.");
        return;
      }

      setInviteEmail(invite.email);
      setDisplayName(invite.display_name || "");
      setShopName((invite.shops as unknown as { name: string })?.name || "Shop");

      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        setStatus("need-auth");
        return;
      }
      setStatus("ready");
    })();
  }, [token]);

  async function accept() {
    setWorking(true);
    setMessage("");
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setStatus("need-auth");
      setWorking(false);
      return;
    }

    const { data: invite } = await supabase
      .from("shop_invites")
      .select("id, email, display_name, status, shop_id")
      .eq("token", token)
      .eq("status", "pending")
      .maybeSingle();

    if (!invite) {
      setMessage("Invite no longer valid.");
      setWorking(false);
      return;
    }

    if (
      user.email &&
      invite.email &&
      user.email.toLowerCase() !== invite.email.toLowerCase()
    ) {
      setMessage(
        `Sign in with ${invite.email} (invite email), or ask the owner to invite ${user.email}.`
      );
      setWorking(false);
      return;
    }

    let perms: Permissions = { ...SELLER_PERMISSIONS };
    try {
      const raw = localStorage.getItem(`shopbrain_invite_perms_${token}`);
      if (raw) perms = { ...SELLER_PERMISSIONS, ...JSON.parse(raw) };
    } catch {
      /* default seller */
    }

    const { error: memErr } = await supabase.from("shop_members").insert({
      shop_id: invite.shop_id,
      user_id: user.id,
      role: "staff",
      display_name: invite.display_name || user.email?.split("@")[0] || "Staff",
      permissions: perms,
    });

    if (memErr) {
      if (!(memErr.message.includes("duplicate") || memErr.code === "23505")) {
        setMessage(memErr.message);
        setWorking(false);
        return;
      }
    }

    await supabase
      .from("shop_invites")
      .update({ status: "accepted", accepted_at: new Date().toISOString() })
      .eq("id", invite.id);

    try {
      localStorage.removeItem(`shopbrain_invite_perms_${token}`);
    } catch {
      /* */
    }

    setStatus("done");
    setWorking(false);
    router.push("/desk");
    router.refresh();
  }

  return (
    <main className="min-h-screen app-mesh flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="flex flex-col items-center mb-6">
          <BrandMark size="md" />
          <p className="text-[11px] font-semibold tracking-widest text-gold uppercase mt-3">
            ShopBrain
          </p>
        </div>
        <div className="bg-white/90 rounded-2xl border border-white shadow-lg p-6 space-y-4">
          <h1 className="text-lg font-bold text-navy">Join team</h1>
          {status === "loading" && <p className="text-sm text-gray-500">Checking invite…</p>}
          {status === "error" && <p className="text-sm text-red-600">{message}</p>}
          {status === "need-auth" && (
            <>
              <p className="text-sm text-gray-600">
                You’re invited to <strong>{shopName}</strong>
                {displayName ? ` as ${displayName}` : ""}
                {inviteEmail ? ` (${inviteEmail})` : ""}. Create an account or log in, then open
                this link again.
              </p>
              <Link
                href={`/signup`}
                className="block text-center rounded-xl bg-navy text-white font-semibold py-3 text-sm"
              >
                Create account
              </Link>
              <Link
                href={`/login`}
                className="block text-center rounded-xl border border-gray-200 font-semibold py-3 text-sm text-navy"
              >
                Log in
              </Link>
            </>
          )}
          {status === "ready" && (
            <>
              <p className="text-sm text-gray-600">
                Join <strong>{shopName}</strong>
                {displayName ? ` as ${displayName}` : ""}.
              </p>
              {message && <p className="text-sm text-red-600">{message}</p>}
              <button
                type="button"
                disabled={working}
                onClick={accept}
                className="w-full rounded-xl bg-navy text-white font-semibold py-3 text-sm disabled:opacity-60"
              >
                {working ? "Joining…" : "Accept & join"}
              </button>
            </>
          )}
          {status === "done" && (
            <p className="text-sm text-emerald-700">You’re on the team. Opening desk…</p>
          )}
        </div>
      </div>
    </main>
  );
}
