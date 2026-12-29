import Link from "next/link";

export default function PrivacyPage() {
  return (
    <main className="min-h-screen app-mesh px-4 py-10">
      <div className="max-w-lg mx-auto card-lift p-6 space-y-3 text-sm text-gray-700 page-shell">
        <h1 className="text-lg font-bold text-navy">Privacy</h1>
        <p>ShopBrain stores shop, stock, sales, and staff data you enter to run your business.</p>
        <p>Data is kept in your Supabase project. We do not sell your customer lists.</p>
        <p>You may export or delete data from Settings. Contact support to close an account.</p>
        <p className="text-xs text-gray-500">Last updated Dec 2026</p>
        <Link href="/desk" className="text-navy font-semibold underline">Back</Link>
      </div>
    </main>
  );
}
