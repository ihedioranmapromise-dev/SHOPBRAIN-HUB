import Link from "next/link";
import { BrandMark } from "@/components/BrandMark";

export default function AboutPage() {
  return (
    <main className="min-h-screen app-mesh px-4 py-10">
      <div className="max-w-lg mx-auto card-lift p-6 space-y-4 page-shell">
        <div className="flex items-center gap-3">
          <BrandMark size="md" />
          <div>
            <h1 className="text-lg font-bold text-navy">About ShopBrain</h1>
            <p className="text-xs text-gray-500">Phone + desk for high-stock shops</p>
          </div>
        </div>
        <p className="text-sm text-gray-700 leading-relaxed">
          ShopBrain helps Nigerian retail shops track stock, sales, credit, staff, and day close —
          on phone for the owner and desk for the counter. Each location stays its own space.
        </p>
        <p className="text-sm text-gray-700">
          Built for fabrics, electronics, and similar high-stock desks.
        </p>
        <div className="flex flex-wrap gap-3 text-sm">
          <Link href="/support" className="text-navy font-semibold underline">Support</Link>
          <Link href="/privacy" className="text-navy font-semibold underline">Privacy</Link>
          <Link href="/terms" className="text-navy font-semibold underline">Terms</Link>
          <Link href="/desk" className="text-navy font-semibold underline">Desk</Link>
        </div>
      </div>
    </main>
  );
}
