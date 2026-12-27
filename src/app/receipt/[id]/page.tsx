"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { BrandMark } from "@/components/BrandMark";
import { BackButton } from "@/components/BackButton";
import { useShop } from "@/lib/shop-context";
import { receiptWhatsAppText, whatsappShareUrl } from "@/lib/receipt";

type Sale = {
  id: string;
  shop_id: string;
  total: number;
  receipt_number: string | null;
  customer_name: string | null;
  cash_amount: number | null;
  transfer_amount: number | null;
  balance_due: number | null;
  created_at: string;
  voided: boolean;
  void_reason: string | null;
  note: string | null;
};

type Line = {
  product_name: string;
  quantity: number;
  line_total: number;
  unit_price: number;
  product_id?: string;
};

export default function ReceiptPage() {
  const { id } = useParams<{ id: string }>();
  const { active, userId } = useShop();
  const [sale, setSale] = useState<Sale | null>(null);
  const [lines, setLines] = useState<Line[]>([]);
  const [header, setHeader] = useState("");
  const [footer, setFooter] = useState("");
  const [shopName, setShopName] = useState("");
  const [shopPhone, setShopPhone] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [voidReason, setVoidReason] = useState("");
  const [msg, setMsg] = useState<string | null>(null);

  const canView =
    active?.role === "owner" ||
    !!active?.permissions.view_receipts ||
    !!active?.permissions.sell;
  const canVoid =
    active?.role === "owner" || !!active?.permissions.void_receipts;

  useEffect(() => {
    if (!id || !active) return;
    if (!canView) {
      setError("You do not have permission to view receipts. Ask the owner under Staff → Access.");
      return;
    }
    (async () => {
      const supabase = createClient();
      const { data: s, error: err } = await supabase
        .from("sales")
        .select(
          "id, shop_id, total, receipt_number, customer_name, cash_amount, transfer_amount, balance_due, created_at, voided, void_reason, note"
        )
        .eq("id", id)
        .maybeSingle();

      if (err || !s) {
        setError(err?.message || "Receipt not found");
        return;
      }
      if (active.shop_id && s.shop_id !== active.shop_id) {
        setError("This receipt belongs to another location.");
        return;
      }
      setSale(s as Sale);

      const { data: items } = await supabase
        .from("sale_items")
        .select("product_name, quantity, line_total, unit_price, product_id")
        .eq("sale_id", id);
      setLines((items as Line[]) ?? []);

      const { data: shop } = await supabase
        .from("shops")
        .select("name, phone, receipt_header, receipt_footer")
        .eq("id", s.shop_id)
        .single();

      if (shop) {
        setShopName(shop.name);
        setShopPhone(shop.phone || "");
        setHeader(shop.receipt_header || "");
        setFooter(shop.receipt_footer || "Thank you · Powered by ShopBrain");
      }
    })();
  }, [id, active, canView]);

  function printReceipt() {
    window.print();
  }

  function shareWhatsApp() {
    if (!sale) return;
    const text = receiptWhatsAppText({
      shopName,
      receiptNumber: sale.receipt_number || sale.id.slice(0, 8),
      dateLabel: new Date(sale.created_at).toLocaleString(),
      customer: sale.customer_name || "Walk-in",
      lines: lines.map((l) => ({
        name: l.product_name,
        qty: Number(l.quantity),
        lineTotal: Number(l.line_total),
      })),
      total: Number(sale.total),
      cash: Number(sale.cash_amount || 0),
      transfer: Number(sale.transfer_amount || 0),
      credit: Number(sale.balance_due || 0),
      header,
      footer,
      voided: sale.voided,
    });
    window.open(whatsappShareUrl(text), "_blank");
  }

  async function voidSale() {
    if (!sale || !canVoid) return;
    if (!voidReason.trim()) {
      setError("Reason required to void");
      return;
    }
    if (!confirm("Void this receipt? Stock will be restored.")) return;

    const supabase = createClient();
    for (const line of lines) {
      if (!line.product_id) continue;
      const { data: prod } = await supabase
        .from("products")
        .select("quantity")
        .eq("id", line.product_id)
        .single();
      if (prod) {
        const next = Number(prod.quantity) + Number(line.quantity);
        await supabase.from("products").update({ quantity: next }).eq("id", line.product_id);
        await supabase.from("stock_movements").insert({
          shop_id: sale.shop_id,
          product_id: line.product_id,
          kind: "adjust",
          quantity_delta: Number(line.quantity),
          quantity_after: next,
          reason: `Void ${sale.receipt_number || sale.id}: ${voidReason.trim()}`,
          created_by: userId,
        });
      }
    }

    const { error: err } = await supabase
      .from("sales")
      .update({
        voided: true,
        void_reason: voidReason.trim(),
        voided_at: new Date().toISOString(),
        voided_by: userId,
        balance_due: 0,
      })
      .eq("id", sale.id);

    if (err) setError(err.message);
    else {
      setMsg("Receipt voided · stock restored");
      setSale({ ...sale, voided: true, void_reason: voidReason.trim() });
    }
  }

  if (!active) {
    return (
      <main className="min-h-screen flex items-center justify-center text-sm text-gray-500">
        Opening…
      </main>
    );
  }

  if (!canView) {
    return (
      <main className="min-h-screen app-mesh flex items-center justify-center px-4">
        <div className="max-w-sm bg-white rounded-2xl p-6 text-center space-y-3">
          <p className="text-sm font-semibold text-navy">No receipt access</p>
          <p className="text-xs text-gray-500">
            The owner can enable <strong>View receipts</strong> for you under Staff → Access.
          </p>
          <Link href="/sales" className="text-sm text-navy underline">
            Back to sales
          </Link>
        </div>
      </main>
    );
  }

  if (error && !sale) {
    return (
      <main className="min-h-screen flex items-center justify-center p-4">
        <p className="text-sm text-red-600">{error}</p>
      </main>
    );
  }

  if (!sale) {
    return (
      <main className="min-h-screen flex items-center justify-center text-sm text-gray-500">
        Opening receipt…
      </main>
    );
  }

  return (
    <main className="min-h-screen app-mesh pb-10">
      <header className="bg-navy text-white px-4 py-3 print:hidden">
        <div className="max-w-md mx-auto flex items-center justify-between gap-2">
          <BackButton light />
          <BrandMark size="sm" />
        </div>
      </header>

      <div className="max-w-md mx-auto px-4 pt-4 space-y-3 print:pt-0">
        <div className="flex flex-wrap gap-2 print:hidden">
          <button type="button" onClick={printReceipt} className="rounded-xl bg-navy text-white text-sm font-semibold px-4 py-2.5">
            🖨️ Print
          </button>
          <button type="button" onClick={shareWhatsApp} className="rounded-xl border border-navy text-navy text-sm font-semibold px-4 py-2.5">
            WhatsApp
          </button>
          <Link href="/sales" className="rounded-xl border text-sm px-4 py-2.5">Sales</Link>
        </div>

        <article id="receipt-doc" className="rounded-2xl bg-white border shadow-sm p-6 font-mono text-sm print:shadow-none print:border-0">
          {header && <p className="text-center text-xs text-gray-600 whitespace-pre-wrap mb-2">{header}</p>}
          <p className="text-center font-bold text-navy text-base font-sans">{shopName}</p>
          {shopPhone && <p className="text-center text-xs text-gray-500">{shopPhone}</p>}
          <p className="text-center text-xs mt-2 tracking-wide">
            {sale.receipt_number || sale.id.slice(0, 8)}
          </p>
          {sale.voided && (
            <p className="text-center text-red-600 font-bold text-sm my-2">*** VOID ***</p>
          )}
          <p className="text-center text-[11px] text-gray-500 mt-1">
            {new Date(sale.created_at).toLocaleString()}
          </p>
          <p className="text-center text-[11px] text-gray-500">
            Customer: {sale.customer_name || "Walk-in"}
          </p>
          <hr className="border-dashed my-3" />
          {lines.map((l, i) => (
            <div key={i} className="flex justify-between gap-2 py-0.5">
              <span className="truncate">
                {l.product_name} ×{Number(l.quantity)}
              </span>
              <span>₦{Number(l.line_total).toLocaleString()}</span>
            </div>
          ))}
          <hr className="border-dashed my-3" />
          <div className="flex justify-between font-bold font-sans">
            <span>TOTAL</span>
            <span>₦{Number(sale.total).toLocaleString()}</span>
          </div>
          <div className="text-[11px] text-gray-600 mt-2 space-y-0.5">
            <p>Cash ₦{Number(sale.cash_amount || 0).toLocaleString()}</p>
            <p>Transfer ₦{Number(sale.transfer_amount || 0).toLocaleString()}</p>
            {Number(sale.balance_due || 0) > 0 && (
              <p>Credit ₦{Number(sale.balance_due).toLocaleString()}</p>
            )}
          </div>
          {sale.voided && sale.void_reason && (
            <p className="text-xs text-red-600 mt-3">Void reason: {sale.void_reason}</p>
          )}
          <p className="text-center text-[11px] text-gray-500 mt-4 whitespace-pre-wrap">{footer}</p>
        </article>

        {canVoid && !sale.voided && (
          <div className="rounded-2xl bg-white border p-4 space-y-2 print:hidden">
            <p className="text-sm font-semibold text-navy">Void / correct</p>
            <p className="text-[11px] text-gray-500">
              Owner enables this under Staff → Access → <strong>Void / correct receipts</strong>.
            </p>
            <input
              value={voidReason}
              onChange={(e) => setVoidReason(e.target.value)}
              placeholder="Reason required"
              className="w-full rounded-xl border px-3 py-2 text-sm"
            />
            <button
              type="button"
              onClick={voidSale}
              className="w-full rounded-xl border border-red-300 text-red-700 text-sm font-semibold py-2.5"
            >
              Void this receipt
            </button>
          </div>
        )}

        {!canVoid && !sale.voided && (
          <p className="text-[11px] text-gray-500 print:hidden">
            Only people with <strong>Void / correct receipts</strong> can void. Owner sets this in Staff.
          </p>
        )}

        {msg && <p className="text-sm text-emerald-700 print:hidden">{msg}</p>}
        {error && <p className="text-sm text-red-600 print:hidden">{error}</p>}
      </div>

      <style jsx global>{`
        @media print {
          body * { visibility: hidden; }
          #receipt-doc, #receipt-doc * { visibility: visible; }
          #receipt-doc {
            position: absolute;
            left: 0;
            top: 0;
            width: 100%;
            border: none !important;
            box-shadow: none !important;
          }
        }
      `}</style>
    </main>
  );
}
