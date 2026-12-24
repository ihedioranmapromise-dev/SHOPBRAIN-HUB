import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { BottomNav } from "@/components/BottomNav";
import { BackButton } from "@/components/BackButton";

export default async function PhonePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: membership } = await supabase
    .from("shop_members")
    .select("shop_id, role, shops(name)")
    .eq("user_id", user.id)
    .limit(1)
    .maybeSingle();

  if (!membership) redirect("/onboarding");

  const shopName = (membership.shops as unknown as { name: string })?.name;
  const today = new Date().toISOString().slice(0, 10);
  const start = `${today}T00:00:00`;
  const end = `${today}T23:59:59`;

  const { data: products } = await supabase
    .from("products")
    .select("id, name, quantity, unit, locked, unit_price")
    .eq("shop_id", membership.shop_id)
    .order("name")
    .limit(30);

  const { data: todaySales } = await supabase
    .from("sales")
    .select("id, total, created_at")
    .eq("shop_id", membership.shop_id)
    .gte("created_at", start)
    .lte("created_at", end)
    .order("created_at", { ascending: false });

  const salesCount = todaySales?.length ?? 0;
  const salesTotal =
    todaySales?.reduce((s, r) => s + Number(r.total || 0), 0) ?? 0;

  const { data: dayClose } = await supabase
    .from("day_closes")
    .select("approved")
    .eq("shop_id", membership.shop_id)
    .eq("close_date", today)
    .maybeSingle();

  const approved = dayClose?.approved === true;

  return (
    <main className="min-h-screen app-mesh-dark text-white max-w-lg mx-auto pb-24">
      <header className="px-4 pt-5 pb-4">
        <BackButton light />
        <p className="text-[10px] text-gold font-semibold tracking-wide mt-2">
          📱 OWNER PHONE
        </p>
        <h1 className="font-semibold text-xl mt-0.5">{shopName}</h1>
        <p className="text-xs text-gray-400 mt-1">Live stock · sales today · approve day</p>
      </header>

      <div className="px-4 space-y-3">
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-2xl bg-white/10 border border-white/10 p-4">
            <p className="text-xs text-gray-400">Sales today</p>
            <p className="text-2xl font-bold mt-1">{salesCount}</p>
          </div>
          <div className="rounded-2xl bg-white/10 border border-white/10 p-4">
            <p className="text-xs text-gray-400">Total ₦</p>
            <p className="text-2xl font-bold text-gold mt-1">
              {salesTotal.toLocaleString()}
            </p>
          </div>
        </div>

        <div className="rounded-2xl bg-white/5 border border-white/10 overflow-hidden">
          <p className="text-xs font-semibold text-gray-400 px-4 pt-3 pb-2">📦 Live stock</p>
          {!products?.length && (
            <p className="text-sm text-gray-500 px-4 pb-4">No items yet. Add stock on desk.</p>
          )}
          <ul className="divide-y divide-white/5">
            {products?.map((p) => (
              <li key={p.id} className="px-4 py-3 flex justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-medium truncate">
                    {p.locked ? "🔒 " : ""}
                    {p.name}
                  </p>
                  <p className="text-[11px] text-gray-400">
                    {Number(p.quantity)} {p.unit || "pcs"}
                  </p>
                </div>
                <p className="text-sm text-gold shrink-0">
                  ₦{Number(p.unit_price ?? 0).toLocaleString()}
                </p>
              </li>
            ))}
          </ul>
        </div>

        {todaySales && todaySales.length > 0 && (
          <div className="rounded-2xl bg-white/5 border border-white/10 overflow-hidden">
            <p className="text-xs font-semibold text-gray-400 px-4 pt-3 pb-2">🧾 Today</p>
            <ul className="divide-y divide-white/5">
              {todaySales.slice(0, 8).map((s) => (
                <li key={s.id} className="px-4 py-2.5 flex justify-between text-sm">
                  <span className="text-gray-400">
                    {new Date(s.created_at).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                  <span className="font-medium">₦{Number(s.total).toLocaleString()}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div
          className={`rounded-2xl p-4 border ${
            approved
              ? "bg-emerald-500/15 border-emerald-500/30"
              : "bg-gold/15 border-gold/30"
          }`}
        >
          <p className="text-sm font-semibold text-gold">
            {approved ? "✅ Day approved" : "✅ Approve the day"}
          </p>
          <p className="text-xs text-gray-400 mt-1">
            {approved
              ? "Today is locked as approved."
              : "Review totals, then approve when the day is done."}
          </p>
          {!approved && (
            <Link
              href="/day-close"
              className="mt-3 inline-flex text-xs font-semibold text-navy bg-gold rounded-lg px-3 py-2"
            >
              Open day close
            </Link>
          )}
        </div>

        <Link
          href="/desk"
          className="block text-center text-sm text-gold py-2 font-medium"
        >
          💻 Open desk →
        </Link>
      </div>

      <BottomNav />
    </main>
  );
}
