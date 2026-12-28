import Link from "next/link";
import { BrandMark } from "@/components/BrandMark";

export default function HomePage() {
  return (
    <main className="min-h-screen app-mesh-dark text-white flex flex-col px-5 pt-10 pb-12">
      <div className="max-w-md w-full mx-auto flex-1 flex flex-col">
        <div className="flex items-center justify-center gap-3">
          <BrandMark size="md" />
          <p className="text-gold text-xs font-semibold tracking-[0.2em] uppercase">
            ShopBrain
          </p>
        </div>

        <div className="mt-10 flex-1 flex flex-col justify-center">
          <h1 className="text-2xl sm:text-3xl font-bold leading-snug text-center">
            Phone + desk accounting
            <br />
            <span className="text-gold">for real shops</span>
          </h1>
          <p className="text-gray-400 text-sm text-center mt-4 leading-relaxed px-2">
            <span className="text-white">📱 Phone</span> — owner live stock, lock, day status.
            <br />
            <span className="text-white">💻 Desk</span> — sales, receipts, staff names, day close.
            <br />
            Each location is its own space.
          </p>

          <div className="flex flex-col gap-3 mt-10">
            <Link
              href="/signup"
              className="rounded-xl bg-gold text-navy-dark font-semibold px-6 py-3.5 text-sm text-center shadow-lg shadow-gold/20 transition hover:brightness-105"
            >
              Create account
            </Link>
            <Link
              href="/login"
              className="rounded-xl border border-gray-600 text-white font-medium px-6 py-3.5 text-sm text-center transition hover:border-gold hover:text-gold"
            >
              Log in
            </Link>
          </div>
        </div>

        <p className="text-xs text-gray-500 text-center pt-8">ShopBrain · production</p>
      </div>
    </main>
  );
}
