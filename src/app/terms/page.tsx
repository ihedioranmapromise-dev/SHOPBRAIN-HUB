import Link from "next/link";

export default function TermsPage() {
  return (
    <main className="min-h-screen app-mesh px-4 py-10">
      <div className="max-w-lg mx-auto card-lift p-6 space-y-3 text-sm text-gray-700 page-shell">
        <h1 className="text-lg font-bold text-navy">Terms</h1>
        <p>ShopBrain is provided as software to help manage retail operations.</p>
        <p>You are responsible for the accuracy of stock, prices, and sales you record.</p>
        <p>Service may change as the product grows. Paid plans, if any, will be announced separately.</p>
        <p className="text-xs text-gray-500">Last updated Dec 2026</p>
        <Link href="/desk" className="text-navy font-semibold underline">Back</Link>
      </div>
    </main>
  );
}
