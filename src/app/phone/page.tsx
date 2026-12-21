import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export default async function PhonePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: membership } = await supabase
    .from("shop_members")
    .select("role, shops(name)")
    .eq("user_id", user.id)
    .limit(1)
    .maybeSingle();

  if (!membership) redirect("/onboarding");

  const shopName = (membership.shops as unknown as { name: string })?.name;

  return (
    <main className="min-h-screen bg-navy-dark text-white max-w-md mx-auto">
      <header className="px-4 py-5 border-b border-white/10">
        <p className="text-xs text-gold tracking-wide">OWNER PHONE</p>
        <h1 className="font-semibold text-lg">{shopName}</h1>
      </header>
      <div className="px-4 py-6 space-y-4">
        <div className="rounded-xl bg-white/5 border border-white/10 p-4">
          <p className="text-sm text-gray-300">Live feed</p>
          <p className="text-xs text-gray-500 mt-2">
            Recent sales and stock moves will show here once sales are wired.
          </p>
        </div>
        <div className="rounded-xl bg-white/5 border border-white/10 p-4">
          <p className="text-sm text-gray-300">Day summary</p>
          <p className="text-xs text-gray-500 mt-2">
            Approve the day will land here after day-close is built.
          </p>
        </div>
        <Link
          href="/desk"
          className="block text-center text-sm text-gold py-3"
        >
          Open desk →
        </Link>
      </div>
    </main>
  );
}
