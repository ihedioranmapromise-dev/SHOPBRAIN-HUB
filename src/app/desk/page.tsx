import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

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

  return (
    <main className="min-h-screen bg-[#F7F8FA]">
      <header className="bg-navy text-white px-4 py-4">
        <div className="max-w-3xl mx-auto flex items-center justify-between">
          <div>
            <p className="text-xs text-gold font-medium tracking-wide">DESK</p>
            <h1 className="font-semibold">{shop.name}</h1>
          </div>
          <nav className="flex gap-3 text-sm">
            <Link href="/phone" className="text-gray-300 hover:text-white">
              Phone
            </Link>
            <Link href="/settings" className="text-gray-300 hover:text-white">
              Settings
            </Link>
          </nav>
        </div>
      </header>

      <div className="max-w-3xl mx-auto px-4 py-8 space-y-4">
        <p className="text-sm text-gray-600">
          Logged in as {user.email}. Role: {membership.role}.
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          <Link
            href="/products"
            className="rounded-xl bg-white border border-gray-100 p-5 shadow-sm hover:border-gold"
          >
            <p className="font-semibold text-navy">Products / stock</p>
            <p className="text-sm text-gray-500 mt-1">Add and manage items</p>
          </Link>
          <Link
            href="/sales"
            className="rounded-xl bg-white border border-gray-100 p-5 shadow-sm hover:border-gold"
          >
            <p className="font-semibold text-navy">Sales</p>
            <p className="text-sm text-gray-500 mt-1">Record sales & receipts</p>
          </Link>
          <Link
            href="/day-close"
            className="rounded-xl bg-white border border-gray-100 p-5 shadow-sm hover:border-gold"
          >
            <p className="font-semibold text-navy">Day close</p>
            <p className="text-sm text-gray-500 mt-1">Summary & Approve the day</p>
          </Link>
          <Link
            href="/staff"
            className="rounded-xl bg-white border border-gray-100 p-5 shadow-sm hover:border-gold"
          >
            <p className="font-semibold text-navy">Staff</p>
            <p className="text-sm text-gray-500 mt-1">Invite team members</p>
          </Link>
        </div>
        <p className="text-xs text-gray-400 pt-4">
          Core modules are wired next — products, sales, day close, staff,
          phone view.
        </p>
      </div>
    </main>
  );
}
