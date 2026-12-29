"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { BrandMark } from "@/components/BrandMark";
import { BackButton } from "@/components/BackButton";
import { DeskSidebar } from "@/components/DeskSidebar";
import { ShopSwitcher } from "@/components/ShopSwitcher";
import { OperatorGate } from "@/components/OperatorGate";
import { useShop } from "@/lib/shop-context";

function toCsv(rows: Record<string, unknown>[]) {
  if (!rows.length) return "";
  const keys = Object.keys(rows[0]);
  const lines = [keys.join(",")];
  for (const r of rows) {
    lines.push(
      keys
        .map((k) => {
          const v = r[k];
          const s = v == null ? "" : String(v);
          return `"${s.replace(/"/g, '""')}"`;
        })
        .join(",")
    );
  }
  return lines.join("\n");
}

function download(filename: string, text: string) {
  const blob = new Blob([text], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function ExportPage() {
  const { active } = useShop();
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!active || active.role !== "owner") {
    return (
      <main className="min-h-screen flex items-center justify-center text-sm">Owner only</main>
    );
  }

  const shopId = active.shop_id;
  const shopName = active.shop.name;

  async function exportTable(table: "products" | "sales" | "customers") {
    setBusy(true);
    setError(null);
    const supabase = createClient();
    const { data, error: err } = await supabase.from(table).select("*").eq("shop_id", shopId);
    setBusy(false);
    if (err) {
      setError(err.message);
      return;
    }
    const csv = toCsv((data as Record<string, unknown>[]) ?? []);
    download(`${shopName.replace(/\s+/g, "_")}_${table}.csv`, csv || "empty");
    setMsg(`Downloaded ${table}.csv`);
  }

  function emailExport() {
    const {
      data: { session },
    } = { data: { session: null } };
    void session;
    const subject = encodeURIComponent(`ShopBrain export · ${shopName}`);
    const body = encodeURIComponent(
      `Attach the CSV files downloaded from ShopBrain Export for ${shopName}.\n\nGenerated ${new Date().toLocaleString()}`
    );
    // Open mail client; user attaches CSVs after download (free, no SMTP cost)
    window.location.href = `mailto:?subject=${subject}&body=${body}`;
    setMsg("Mail app opened — attach the CSV files you downloaded");
  }

  const body = (
    <div className="space-y-4 page-shell">
      <p className="text-sm text-gray-600">Download CSV for this location, then email if needed.</p>
      <div className="grid gap-2">
        <button type="button" disabled={busy} onClick={() => exportTable("products")} className="rounded-xl bg-navy text-white py-3 text-sm font-semibold">
          Export stock
        </button>
        <button type="button" disabled={busy} onClick={() => exportTable("sales")} className="rounded-xl bg-navy text-white py-3 text-sm font-semibold">
          Export sales
        </button>
        <button type="button" disabled={busy} onClick={() => exportTable("customers")} className="rounded-xl bg-navy text-white py-3 text-sm font-semibold">
          Export customers
        </button>
        <button type="button" onClick={emailExport} className="rounded-xl border border-navy text-navy py-3 text-sm font-semibold">
          Open email to send export
        </button>
      </div>
      {msg && <p className="text-sm text-emerald-700">{msg}</p>}
      {error && <p className="text-sm text-red-600">{error}</p>}
    </div>
  );

  return (
    <OperatorGate>
      <div className="hidden md:flex min-h-screen desk-canvas">
        <DeskSidebar shopName={shopName} role="owner" />
        <div className="flex-1">
          <header className="h-14 bg-white/80 backdrop-blur border-b flex items-center justify-between px-8">
            <div className="flex items-center gap-3">
              <BackButton />
              <h1 className="text-sm font-semibold text-navy">Export</h1>
            </div>
            <ShopSwitcher />
          </header>
          <div className="p-8 max-w-md">{body}</div>
        </div>
      </div>
      <main className="md:hidden min-h-screen app-mesh p-4">
        <div className="flex items-center gap-2 mb-4">
          <BackButton />
          <BrandMark size="sm" />
          <h1 className="font-semibold text-navy">Export</h1>
        </div>
        {body}
      </main>
    </OperatorGate>
  );
}
