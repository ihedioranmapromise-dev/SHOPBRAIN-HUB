export function buildReceiptNumber(shopPrefix: string, date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  const rand = Math.floor(1000 + Math.random() * 9000);
  const pre = (shopPrefix || "SB").replace(/[^A-Za-z0-9]/g, "").slice(0, 4).toUpperCase() || "SB";
  return `${pre}-${y}${m}${d}-${rand}`;
}

export function receiptWhatsAppText(opts: {
  shopName: string;
  receiptNumber: string;
  dateLabel: string;
  customer: string;
  lines: { name: string; qty: number; lineTotal: number }[];
  total: number;
  cash: number;
  transfer: number;
  credit: number;
  header?: string | null;
  footer?: string | null;
  voided?: boolean;
}) {
  const parts: string[] = [];
  if (opts.header) parts.push(opts.header);
  parts.push(opts.shopName);
  parts.push(`Receipt: ${opts.receiptNumber}`);
  if (opts.voided) parts.push("*** VOID ***");
  parts.push(opts.dateLabel);
  parts.push(`Customer: ${opts.customer || "Walk-in"}`);
  parts.push("----------");
  for (const l of opts.lines) {
    parts.push(`${l.name} x${l.qty}  ₦${l.lineTotal.toLocaleString()}`);
  }
  parts.push("----------");
  parts.push(`TOTAL  ₦${opts.total.toLocaleString()}`);
  parts.push(`Cash ₦${opts.cash.toLocaleString()} · Transfer ₦${opts.transfer.toLocaleString()}`);
  if (opts.credit > 0) parts.push(`Credit ₦${opts.credit.toLocaleString()}`);
  if (opts.footer) parts.push(opts.footer);
  else parts.push("Thank you · ShopBrain");
  return parts.join("\n");
}

export function whatsappShareUrl(text: string, phone?: string) {
  const q = encodeURIComponent(text);
  if (phone) {
    const n = phone.replace(/\D/g, "");
    return `https://wa.me/${n}?text=${q}`;
  }
  return `https://wa.me/?text=${q}`;
}
