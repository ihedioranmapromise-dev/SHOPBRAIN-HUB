import Link from "next/link";

export default function HomePage() {
  return (
    <main className="min-h-screen bg-navy-dark text-white flex flex-col items-center justify-center px-6">
      <div className="max-w-md w-full text-center space-y-6">
        <p className="text-gold text-sm font-semibold tracking-widest uppercase">
          ShopBrain
        </p>
        <h1 className="text-3xl font-bold leading-tight">
          Phone + desk accounting for high-stock shops
        </h1>
        <p className="text-gray-400 text-sm">
          Live stock, sales, and day close — owner on phone, staff on desk.
        </p>
        <div className="flex flex-col sm:flex-row gap-3 justify-center pt-4">
          <Link
            href="/signup"
            className="rounded-lg bg-gold text-navy-dark font-semibold px-6 py-3 text-sm"
          >
            Create account
          </Link>
          <Link
            href="/login"
            className="rounded-lg border border-gray-600 text-white font-medium px-6 py-3 text-sm"
          >
            Log in
          </Link>
        </div>
        <p className="text-xs text-gray-500 pt-8">
          Looking for the public demo?{" "}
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
