import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { BottomNav } from "@/components/BottomNav";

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

  const { data: products } = await supabase
    .from("products")
    .select("id, name, quantity, unit, locked, unit_price")
    .eq("shop_id", membership.shop_id)
    .order("name")
    .limit(30);

  return (
    <main className="min-h-screen app-mesh-dark text-white max-w-lg mx-auto pb-24">
      <header className="px-4 pt-6 pb-4">
        <p className="text-[10px] text-gold font-semibold tracking-wide">📱 OWNER PHONE</p>
        <h1 className="font-semibold text-xl mt-0.5">{shopName}</h1>
        <p className="text-xs text-gray-400 mt-1">Live stock · lock · day control</p>
      </header>

      <div className="px-4 space-y-3">
        <div className="rounded-2xl bg-white/10 border border-white/10 p-4">
          <p className="text-xs text-gray-400">Items in stock</p>
          <p className="text-3xl font-bold text-white mt-1">{products?.length ?? 0}</p>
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

        <div className="rounded-2xl bg-gold/15 border border-gold/30 p-4">
          <p className="text-sm font-semibold text-gold">✅ Approve the day</p>
          <p className="text-xs text-gray-400 mt-1">
            Full day close lands when sales module is live.
          </p>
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
