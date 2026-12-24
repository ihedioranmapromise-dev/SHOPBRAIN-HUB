import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { BrandMark } from "@/components/BrandMark";
import { BottomNav } from "@/components/BottomNav";
import { DeskSidebar } from "@/components/DeskSidebar";

const MODULES = [
  {
    href: "/products",
    emoji: "📦",
    title: "Stock",
    desc: "Units, cost & selling price",
  },
  {
    href: "/sales",
    emoji: "🧾",
    title: "Sales",
    desc: "Record sales & receipts",
  },
  {
    href: "/day-close",
    emoji: "✅",
    title: "Day close",
    desc: "Summary & Approve the day",
  },
  {
    href: "/phone",
    emoji: "📱",
    title: "Phone",
    desc: "Owner live view & lock",
  },
  {
    href: "/staff",
    emoji: "👥",
    title: "Staff",
    desc: "Invite desk users",
  },
  {
    href: "/settings",
    emoji: "⚙️",
    title: "Settings",
    desc: "Shop profile & logout",
  },
] as const;

type ProductRow = {
  id: string;
  name: string;
  unit: string | null;
  quantity: number;
  unit_price: number | null;
  cost_price: number | null;
  locked: boolean;
};

export default async function DeskPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: membership } = await supabase
    .from("shop_members")
    .select("shop_id, role, shops(id, name, type, city)")
    .eq("user_id", user.id)
    .limit(1)
    .maybeSingle();

  if (!membership) redirect("/onboarding");

  const shop = membership.shops as unknown as {
    id: string;
    name: string;
    type: string;
    city: string | null;
  };

  const { count: productCount } = await supabase
    .from("products")
    .select("id", { count: "exact", head: true })
    .eq("shop_id", membership.shop_id);

  const { data: recentProducts } = await supabase
    .from("products")
    .select("id, name, unit, quantity, unit_price, cost_price, locked")
    .eq("shop_id", membership.shop_id)
    .order("updated_at", { ascending: false })
    .limit(8);

  const products = (recentProducts as ProductRow[]) ?? [];

  const today = new Date().toISOString().slice(0, 10);
  const start = `${today}T00:00:00`;
  const end = `${today}T23:59:59`;

  const { data: todaySales } = await supabase
    .from("sales")
    .select("total")
    .eq("shop_id", membership.shop_id)
    .gte("created_at", start)
    .lte("created_at", end);

  const salesCount = todaySales?.length ?? 0;
  const salesTotal =
    todaySales?.reduce((s, r) => s + Number(r.total || 0), 0) ?? 0;

  const { data: dayClose } = await supabase
    .from("day_closes")
    .select("approved")
    .eq("shop_id", membership.shop_id)
    .eq("close_date", today)
    .maybeSingle();

  const dayStatus = dayClose?.approved ? "Approved" : "Open";

  return (
    <>
      <main className="md:hidden min-h-screen app-mesh pb-24">
        <header className="bg-navy text-white px-4 pt-5 pb-6 rounded-b-3xl shadow-lg">
          <div className="max-w-lg mx-auto">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <BrandMark size="sm" />
                <div className="min-w-0">
                  <p className="text-[10px] text-gold font-semibold tracking-wide">
                    💻 DESK
                  </p>
                  <h1 className="font-semibold truncate text-lg">{shop.name}</h1>
                </div>
              </div>
              <Link
                href="/phone"
                className="shrink-0 rounded-full bg-white/10 px-3 py-1.5 text-xs font-medium"
              >
                📱 Phone
              </Link>
            </div>
            <div className="mt-4 flex gap-2">
              <div className="flex-1 rounded-xl bg-white/10 px-3 py-2.5">
                <p className="text-[10px] text-gray-400">Stock</p>
                <p className="text-lg font-bold text-white">{productCount ?? 0}</p>
              </div>
              <div className="flex-1 rounded-xl bg-white/10 px-3 py-2.5">
                <p className="text-[10px] text-gray-400">Today ₦</p>
                <p className="text-lg font-bold text-gold">
                  {salesTotal.toLocaleString()}
                </p>
              </div>
            </div>
          </div>
        </header>

        <div className="max-w-lg mx-auto px-4 pt-5">
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">
            Modules
          </p>
          <div className="grid grid-cols-2 gap-3">
            {MODULES.map((m) => (
              <Link
                key={m.href}
                href={m.href}
                className="rounded-2xl bg-white/90 border border-white shadow-sm p-4"
              >
                <span className="text-2xl" aria-hidden>
                  {m.emoji}
                </span>
                <p className="font-semibold text-navy mt-2 text-sm">{m.title}</p>
                <p className="text-xs text-gray-500 mt-0.5 leading-snug">{m.desc}</p>
              </Link>
            ))}
          </div>
        </div>

        <BottomNav />
      </main>

      <div className="hidden md:flex min-h-screen bg-[#E8ECF2]">
        <DeskSidebar shopName={shop.name} role={membership.role} />

        <div className="flex-1 flex flex-col min-w-0">
          <header className="h-14 shrink-0 bg-white border-b border-gray-200 flex items-center justify-between px-8">
            <div>
              <h1 className="text-sm font-semibold text-navy">Overview</h1>
              <p className="text-xs text-gray-500">
                {shop.city ? `${shop.city} · ` : ""}
                {shop.type.replace("_", " ")} · Desk workspace
              </p>
            </div>
            <div className="flex items-center gap-3">
              <Link
                href="/sales"
                className="rounded-lg bg-navy text-white text-xs font-semibold px-4 py-2 hover:bg-navy-dark"
              >
                ＋ New sale
              </Link>
              <Link
                href="/products"
                className="rounded-lg border border-gray-200 text-navy text-xs font-semibold px-4 py-2 hover:border-gold"
              >
                ＋ Add stock
              </Link>
            </div>
          </header>

          <div className="flex-1 overflow-auto p-8">
            <div className="grid grid-cols-4 gap-4 mb-8">
              <Kpi label="Stock items" value={String(productCount ?? 0)} hint="In catalogue" />
              <Kpi
                label="Today sales"
                value={`₦${salesTotal.toLocaleString()}`}
                hint={`${salesCount} transaction${salesCount === 1 ? "" : "s"}`}
              />
              <Kpi
                label="Day status"
                value={dayStatus}
                hint={dayStatus === "Approved" ? "Closed for today" : "Not approved yet"}
                gold={dayStatus === "Approved"}
              />
              <Kpi label="Role" value={membership.role} hint={user.email ?? ""} gold />
            </div>

            <div className="grid grid-cols-12 gap-6">
              <section className="col-span-8 bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
                <div className="flex items-center justify-between px-5 py-3.5 border-b border-gray-100">
                  <div>
                    <h2 className="text-sm font-semibold text-navy">Stock snapshot</h2>
                    <p className="text-xs text-gray-500">Recent items · cost & sell</p>
                  </div>
                  <Link href="/products" className="text-xs font-semibold text-navy hover:text-gold">
                    Open stock →
                  </Link>
                </div>

                {products.length === 0 ? (
                  <div className="px-5 py-12 text-center">
                    <p className="text-sm font-medium text-navy">No stock yet</p>
                    <p className="text-xs text-gray-500 mt-1">
                      Add items with unit, cost price, and selling price.
                    </p>
                    <Link
                      href="/products"
                      className="inline-block mt-4 text-xs font-semibold text-white bg-navy rounded-lg px-4 py-2"
                    >
                      Go to Stock
                    </Link>
                  </div>
                ) : (
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="bg-gray-50 text-[11px] uppercase tracking-wide text-gray-500">
                        <th className="px-5 py-2.5 font-semibold">Item</th>
                        <th className="px-3 py-2.5 font-semibold">Qty</th>
                        <th className="px-3 py-2.5 font-semibold">Cost</th>
                        <th className="px-3 py-2.5 font-semibold">Sell</th>
                        <th className="px-5 py-2.5 font-semibold text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {products.map((p) => (
                        <tr key={p.id} className="hover:bg-gray-50/80">
                          <td className="px-5 py-3 font-medium text-navy">
                            {p.locked ? "🔒 " : ""}
                            {p.name}
                          </td>
                          <td className="px-3 py-3 text-gray-600">
                            {Number(p.quantity)} {p.unit || "pcs"}
                          </td>
                          <td className="px-3 py-3 text-gray-600">
                            {p.cost_price != null
                              ? `₦${Number(p.cost_price).toLocaleString()}`
                              : "—"}
                          </td>
                          <td className="px-3 py-3 font-medium text-navy">
                            ₦{Number(p.unit_price ?? 0).toLocaleString()}
                          </td>
                          <td className="px-5 py-3 text-right">
                            <span
                              className={`text-[11px] font-semibold rounded-full px-2 py-0.5 ${
                                p.locked
                                  ? "bg-amber-50 text-amber-700"
                                  : "bg-emerald-50 text-emerald-700"
                              }`}
                            >
                              {p.locked ? "Locked" : "Open"}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </section>

              <section className="col-span-4 space-y-4">
                <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
                  <h2 className="text-sm font-semibold text-navy mb-3">Quick actions</h2>
                  <div className="space-y-2">
                    {MODULES.slice(0, 4).map((m) => (
                      <Link
                        key={m.href}
                        href={m.href}
                        className="flex items-center gap-3 rounded-lg border border-gray-100 px-3 py-2.5 hover:border-gold/50 hover:bg-gray-50"
                      >
                        <span className="text-lg">{m.emoji}</span>
                        <div>
                          <p className="text-sm font-medium text-navy">{m.title}</p>
                          <p className="text-[11px] text-gray-500">{m.desc}</p>
                        </div>
                      </Link>
                    ))}
                  </div>
                </div>

                <div className="bg-navy rounded-xl p-5 text-white">
                  <p className="text-[10px] text-gold font-semibold tracking-wide">OWNER</p>
                  <p className="text-sm font-semibold mt-1">Phone control</p>
                  <p className="text-xs text-gray-400 mt-2 leading-relaxed">
                    Live stock, lock items, and Approve the day from the phone view.
                  </p>
                  <Link
                    href="/phone"
                    className="mt-4 inline-flex text-xs font-semibold text-navy bg-gold rounded-lg px-3 py-2"
                  >
                    Open phone view
                  </Link>
                </div>
              </section>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

function Kpi({
  label,
  value,
  hint,
  gold,
  muted,
}: {
  label: string;
  value: string;
  hint: string;
  gold?: boolean;
  muted?: boolean;
}) {
  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm px-5 py-4">
      <p className="text-[11px] font-semibold text-gray-500 uppercase tracking-wide">
        {label}
      </p>
      <p
        className={`text-2xl font-bold mt-1 capitalize ${
          gold ? "text-gold" : muted ? "text-gray-400" : "text-navy"
        }`}
      >
        {value}
      </p>
      <p className="text-[11px] text-gray-400 mt-1 truncate">{hint}</p>
    </div>
  );
}
