import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { BrandMark } from "@/components/BrandMark";
import { BottomNav } from "@/components/BottomNav";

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

  return (
    <main className="min-h-screen app-mesh pb-24">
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
              <p className="text-[10px] text-gray-400">Stock items</p>
              <p className="text-lg font-bold text-white">{productCount ?? 0}</p>
            </div>
            <div className="flex-1 rounded-xl bg-white/10 px-3 py-2.5">
              <p className="text-[10px] text-gray-400">Role</p>
              <p className="text-lg font-bold text-gold capitalize">
                {membership.role}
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
              className="rounded-2xl bg-white/90 border border-white shadow-sm p-4 hover:border-gold/40 transition-colors"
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
  );
}
