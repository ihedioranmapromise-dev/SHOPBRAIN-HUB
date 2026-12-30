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
  const [email, setEmail] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [filesReady, setFilesReady] = useState(false);

  if (!active || active.role !== "owner") {
    return (
      <main className="min-h-screen flex items-center justify-center text-sm">Owner only</main>
    );
  }

  const shopId = active.shop_id;
  const shopName = active.shop.name;
  const safe = shopName.replace(/\s+/g, "_");

  async function ensureEmail() {
    if (email) return email;
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    const e = user?.email || "";
    setEmail(e);
    return e;
  }

  async function exportFullBackup() {
    setBusy(true);
    setError(null);
    setMsg(null);
    setFilesReady(false);
    const supabase = createClient();
    await ensureEmail();

    const tables: { name: string; file: string }[] = [
      { name: "products", file: `${safe}_stock.csv` },
      { name: "sales", file: `${safe}_sales.csv` },
      { name: "customers", file: `${safe}_customers.csv` },
    ];

    let any = false;
    for (const t of tables) {
      const { data, error: err } = await supabase.from(t.name).select("*").eq("shop_id", shopId);
      if (err) {
        if (t.name === "customers" && err.message.includes("customers")) continue;
        setError(err.message);
        setBusy(false);
        return;
      }
      const rows = (data as Record<string, unknown>[]) ?? [];
      if (rows.length) any = true;
      download(t.file, toCsv(rows) || "empty");
      await new Promise((r) => setTimeout(r, 400));
    }

    // day closes if table exists
    const { data: closes } = await supabase.from("day_closes").select("*").eq("shop_id", shopId);
    if (closes?.length) {
      any = true;
      download(`${safe}_day_closes.csv`, toCsv(closes as Record<string, unknown>[]));
    }

    const { data: orders } = await supabase.from("store_orders").select("*").eq("shop_id", shopId);
    if (orders?.length) {
      any = true;
      download(`${safe}_store_orders.csv`, toCsv(orders as Record<string, unknown>[]));
    }

    setBusy(false);
    if (!any) {
      setError("No data to export for this shop yet");
      return;
    }
    setFilesReady(true);
    setMsg("Backup files downloaded. Next: open Gmail and attach them.");
  }

  async function openGmail() {
    const e = await ensureEmail();
    const subject = encodeURIComponent(`ShopBrain backup · ${shopName} · ${new Date().toLocaleDateString()}`);
    const body = encodeURIComponent(
      `ShopBrain full backup for ${shopName}.\n\nAttach the CSV files that just downloaded (stock, sales, customers, etc.).\n\nKeep this email so nothing is lost.\n\nGenerated ${new Date().toLocaleString()}`
    );
    // Gmail compose (works on phone + desktop when signed into Google)
    const gmail = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(e)}&su=${subject}&body=${body}`;
    window.open(gmail, "_blank");
  }

  const body = (
    <div className="space-y-4 page-shell">
      <p className="text-sm text-gray-600">
        Download a full backup for <strong>{shopName}</strong>, then attach the files in Gmail to{" "}
        <strong>{email || "your account email"}</strong>.
      </p>
      <button
        type="button"
        disabled={busy}
        onClick={exportFullBackup}
        className="w-full rounded-xl bg-navy text-white py-3 text-sm font-semibold"
      >
        {busy ? "Preparing…" : "1. Download full backup"}
      </button>
      <button
        type="button"
        disabled={!filesReady && !email}
        onClick={openGmail}
        className="w-full rounded-xl border-2 border-navy text-navy py-3 text-sm font-semibold disabled:opacity-50"
      >
        2. Open Gmail to attach files
      </button>
      <p className="text-[11px] text-gray-500">
        Free method: files save on this device, then you attach them in Gmail (same idea as saving a backup offline).
      </p>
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
              <h1 className="text-sm font-semibold text-navy">Export backup</h1>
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
