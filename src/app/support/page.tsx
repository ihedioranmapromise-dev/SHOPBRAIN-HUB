"use client";

import Link from "next/link";
import { BrandMark } from "@/components/BrandMark";

const SUPPORT_EMAIL = "support@shopbrain.app";

export default function SupportPage() {
  return (
    <main className="min-h-screen app-mesh px-4 py-10">
      <div className="max-w-lg mx-auto card-lift p-6 space-y-4 page-shell">
        <div className="flex items-center gap-3">
          <BrandMark size="sm" />
          <h1 className="text-lg font-bold text-navy">Support</h1>
        </div>
        <p className="text-sm text-gray-700">Email us for help with your shop account.</p>
        <a
          href={`mailto:${SUPPORT_EMAIL}?subject=ShopBrain%20support`}
          className="block rounded-xl bg-navy text-white text-center font-semibold py-3 text-sm"
        >
          {SUPPORT_EMAIL}
        </a>
        <p className="text-xs text-gray-500">
          Replace this address in code/settings with your real support inbox when ready.
        </p>
        <Link href="/desk" className="text-sm text-navy underline">Back</Link>
      </div>
    </main>
  );
}
