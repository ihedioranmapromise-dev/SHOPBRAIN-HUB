import Link from "next/link";

export default function ProductsPlaceholder() {
  return (
    <main className="min-h-screen p-8 max-w-lg mx-auto">
      <Link href="/desk" className="text-sm text-navy">
        ← Desk
      </Link>
      <h1 className="text-xl font-bold text-navy mt-4">Products / stock</h1>
      <p className="text-sm text-gray-500 mt-2">
        Next build chunk: add, edit, lock items. Schema is already in
        supabase/schema.sql.
      </p>
    </main>
  );
}
