import Link from "next/link";
import { BrandMark } from "@/components/BrandMark";
import { DeviceMockups } from "@/components/DeviceMockups";

export default function HomePage() {
  return (
    <main className="min-h-screen app-mesh-dark text-white flex flex-col px-5 pt-10 pb-12">
      <div className="max-w-md w-full mx-auto flex-1 flex flex-col">
        <div className="flex items-center justify-center gap-2">
          <BrandMark size="sm" />
          <p className="text-gold text-xs font-semibold tracking-[0.2em] uppercase">
            ShopBrain
          </p>
        </div>

        <div className="mt-8 flex-1 flex flex-col justify-center">
          <DeviceMockups />

          <h1 className="text-2xl sm:text-3xl font-bold leading-snug text-center mt-6">
            One system. Two faces.
          </h1>
          <p className="text-gray-400 text-sm text-center mt-3 leading-relaxed px-2">
            <span className="text-white">📱 Phone</span> for the owner — live stock,
            lock, approve the day.
            <br />
            <span className="text-white">💻 Desk</span> for sales — full list,
            receipts, day close.
          </p>

          <div className="flex flex-col gap-3 mt-8">
            <Link
              href="/signup"
              className="rounded-xl bg-gold text-navy-dark font-semibold px-6 py-3.5 text-sm text-center shadow-lg shadow-gold/20"
            >
              Create account
            </Link>
            <Link
              href="/login"
              className="rounded-xl border border-gray-600 text-white font-medium px-6 py-3.5 text-sm text-center"
            >
              Log in
            </Link>
          </div>
        </div>

        <p className="text-xs text-gray-500 text-center pt-8">
          Public demo:{" "}
          <a
            href="https://shopbrain-bice.vercel.app/"
            className="text-gold underline"
            target="_blank"
            rel="noreferrer"
          >
            shopbrain-bice.vercel.app
          </a>
        </p>
      </div>
    </main>
  );
}
