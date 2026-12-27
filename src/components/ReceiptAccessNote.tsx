"use client";

import Link from "next/link";

/** Shown in Settings — owner controls who views/voids via Staff, not a separate paid tool */
export function ReceiptAccessNote() {
  return (
    <div className="card-lift p-4 space-y-2">
      <p className="text-sm font-semibold text-navy">Receipt access (who can view / void)</p>
      <p className="text-xs text-gray-600 leading-relaxed">
        Like QuickBooks user rights: the <strong>owner</strong> chooses per person under{" "}
        <Link href="/staff" className="text-navy font-semibold underline">
          Staff → Access
        </Link>
        .
      </p>
      <ul className="text-xs text-gray-600 space-y-1 list-disc pl-4">
        <li>
          <strong>View receipts</strong> — open full receipt, print, WhatsApp share
        </li>
        <li>
          <strong>Void / correct receipts</strong> — void with reason and restore stock (sensitive;
          usually owner or manager only)
        </li>
      </ul>
      <p className="text-[11px] text-gray-500">
        Seller template: view on, void off. Manager template: both on. Change anytime per staff.
      </p>
      <Link
        href="/staff"
        className="inline-block text-sm font-semibold text-navy underline pt-1"
      >
        Open Staff to set access →
      </Link>
    </div>
  );
}
