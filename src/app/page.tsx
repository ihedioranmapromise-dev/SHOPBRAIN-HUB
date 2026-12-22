import Link from "next/link";
import { BrandMark } from "@/components/BrandMark";

export default function HomePage() {
  return (
    <main className="min-h-screen bg-navy-dark text-white flex flex-col px-5 pt-12 pb-10">
      <div className="max-w-md w-full mx-auto flex-1 flex flex-col justify-center">
        <div className="flex justify-center">
          <BrandMark size="lg" />
        </div>
        <p className="text-gold text-xs font-semibold tracking-[0.2em] uppercase text-center mt-5">
          ShopBrain
        </p>
        <h1 className="text-3xl sm:text-4xl font-bold leading-tight text-center mt-4">
          Phone + desk accounting for high-stock shops
        </h1>
        <p className="text-gray-400 text-sm text-center mt-4 leading-relaxed">
          Live stock, sales, and day close — owner on phone, staff on desk.
          Units, cost, and selling price on every item.
        </p>
        <div className="flex flex-col gap-3 mt-10">
          <Link
            href="/signup"
            className="rounded-xl bg-gold text-navy-dark font-semibold px-6 py-3.5 text-sm text-center"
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
        <p className="text-xs text-gray-500 text-center pt-10">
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
