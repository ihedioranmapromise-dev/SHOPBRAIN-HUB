import Link from "next/link";

export default function StaffPlaceholder() {
  return (
    <main className="min-h-screen p-8 max-w-lg mx-auto">
      <Link href="/desk" className="text-sm text-navy">
        ← Desk
      </Link>
      <h1 className="text-xl font-bold text-navy mt-4">Staff</h1>
      <p className="text-sm text-gray-500 mt-2">
        Next: invite staff by email, assign role.
      </p>
    </main>
  );
}
