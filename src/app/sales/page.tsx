import Link from "next/link";

export default function SalesPlaceholder() {
  return (
    <main className="min-h-screen p-8 max-w-lg mx-auto">
      <Link href="/desk" className="text-sm text-navy">
        ← Desk
      </Link>
      <h1 className="text-xl font-bold text-navy mt-4">Sales</h1>
      <p className="text-sm text-gray-500 mt-2">
        Next: record sale, reduce stock, simple receipt.
      </p>
    </main>
  );
}
