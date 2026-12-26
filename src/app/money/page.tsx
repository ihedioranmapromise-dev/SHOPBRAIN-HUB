"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { BrandMark } from "@/components/BrandMark";
import { BottomNav } from "@/components/BottomNav";
import { BackButton } from "@/components/BackButton";
import { DeskSidebar } from "@/components/DeskSidebar";
import { ShopSwitcher } from "@/components/ShopSwitcher";
import { useShop } from "@/lib/shop-context";

type Customer = { id: string; name: string; phone: string | null };

type DebtRow = {
  customer_id: string;
  name: string;
  phone: string | null;
  balance: number;
};

export default function MoneyPage() {
  const { active, tick, userId } = useShop();
  const shopId = active?.shop_id ?? null;
  const shopName = active?.shop.name ?? "Shop";
  const role = active?.role ?? "staff";
  const canMoney = role === "owner" || !!active?.permissions.credit;

  const [rows, setRows] = useState<DebtRow[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [todayCash, setTodayCash] = useState(0);
  const [todayTransfer, setTodayTransfer] = useState(0);
  const [todayCredit, setTodayCredit] = useState(0);
  const [todayCollected, setTodayCollected] = useState(0);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [payCustomerId, setPayCustomerId] = useState("");
  const [payAmount, setPayAmount] = useState("");
  const [payMethod, setPayMethod] = useState<"cash" | "transfer">("cash");
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const today = new Date().toISOString().slice(0, 10);

  async function load() {
    if (!shopId) return;
    setLoading(true);
    const supabase = createClient();
    const start = `${today}T00:00:00`;
    const end = `${today}T23:59:59`;

    const { data: cust } = await supabase
      .from("customers")
      .select("id, name, phone")
      .eq("shop_id", shopId)
      .order("name");
    setCustomers((cust as Customer[]) ?? []);

    const { data: sales } = await supabase
      .from("sales")
      .select("customer_id, customer_name, balance_due, cash_amount, transfer_amount, amount_paid, created_at")
      .eq("shop_id", shopId);

    let cash = 0;
    let transfer = 0;
    let credit = 0;
    for (const s of sales ?? []) {
      const d = (s.created_at || "").slice(0, 10);
      if (d === today) {
        cash += Number(s.cash_amount || 0);
        transfer += Number(s.transfer_amount || 0);
        credit += Number(s.balance_due || 0);
      }
    }
    setTodayCash(cash);
    setTodayTransfer(transfer);
    setTodayCredit(credit);

    const { data: payments } = await supabase
      .from("debt_payments")
      .select("customer_id, amount, created_at, note")
      .eq("shop_id", shopId);

    let collected = 0;
    for (const p of payments ?? []) {
      if ((p.created_at || "").slice(0, 10) === today) collected += Number(p.amount || 0);
    }
    setTodayCollected(collected);

    const bal = new Map<string, { name: string; phone: string | null; balance: number }>();
    for (const s of sales ?? []) {
      if (Number(s.balance_due || 0) <= 0) continue;
      const key = s.customer_id || s.customer_name || "unknown";
      const prev = bal.get(key) || {
        name: s.customer_name || "Customer",
        phone: null,
        balance: 0,
      };
      prev.balance += Number(s.balance_due || 0);
      if (s.customer_name) prev.name = s.customer_name;
      bal.set(key, prev);
    }
    for (const p of payments ?? []) {
      const prev = bal.get(p.customer_id);
      if (prev) prev.balance -= Number(p.amount || 0);
    }
    for (const c of cust ?? []) {
      const prev = bal.get(c.id);
      if (prev) {
        prev.name = c.name;
        prev.phone = c.phone;
      }
    }

    setRows(
      Array.from(bal.entries())
        .map(([customer_id, v]) => ({
          customer_id,
          name: v.name,
          phone: v.phone,
          balance: Math.max(0, Math.round(v.balance * 100) / 100),
        }))
        .filter((r) => r.balance > 0)
        .sort((a, b) => b.balance - a.balance)
    );
    setLoading(false);
  }

  useEffect(() => {
    if (!active || !canMoney) return;
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shopId, tick, canMoney]);

  async function addCustomer(e: React.FormEvent) {
    e.preventDefault();
    if (!shopId || !name.trim()) return;
    const supabase = createClient();
    const { error: err } = await supabase.from("customers").insert({
      shop_id: shopId,
      name: name.trim(),
      phone: phone.trim() || null,
    });
    if (err) {
      setError(err.message.includes("customers") ? "Run migrate_v4_inventory_debt.sql" : err.message);
      return;
    }
    setName("");
    setPhone("");
    setMsg("Customer saved");
    await load();
  }

  async function recordPayment(e: React.FormEvent) {
    e.preventDefault();
    if (!shopId || !payCustomerId) return;
    const amount = Number(payAmount);
    if (!amount || amount <= 0) {
      setError("Enter a valid amount");
      return;
    }
    setError(null);
    const supabase = createClient();
    const { error: err } = await supabase.from("debt_payments").insert({
      shop_id: shopId,
      customer_id: payCustomerId,
      amount,
      created_by: userId,
      note: `Pay-off · ${payMethod}`,
    });
    if (err) {
      setError(err.message);
      return;
    }

    const { data: openSales } = await supabase
      .from("sales")
      .select("id, balance_due, amount_paid, cash_amount, transfer_amount")
      .eq("shop_id", shopId)
      .eq("customer_id", payCustomerId)
      .gt("balance_due", 0)
      .order("created_at", { ascending: true });

    let left = amount;
    for (const s of openSales ?? []) {
      if (left <= 0) break;
      const due = Number(s.balance_due);
      const apply = Math.min(due, left);
      const patch: Record<string, number> = {
        balance_due: due - apply,
        amount_paid: Number(s.amount_paid || 0) + apply,
      };
      if (payMethod === "cash") patch.cash_amount = Number(s.cash_amount || 0) + apply;
      else patch.transfer_amount = Number(s.transfer_amount || 0) + apply;
      await supabase.from("sales").update(patch).eq("id", s.id);
      left -= apply;
    }

    setPayAmount("");
    setMsg(`Collected ₦${amount.toLocaleString()} (${payMethod})`);
    await load();
  }

  const totalDebt = useMemo(() => rows.reduce((s, r) => s + r.balance, 0), [rows]);

  if (!active) {
    return (
      <main className="min-h-screen flex items-center justify-center text-sm text-gray-500">Loading…</main>
    );
  }

  if (!canMoney) {
    return (
      <main className="min-h-screen flex items-center justify-center px-4">
        <p className="text-sm text-navy">No Money access — ask owner to enable Credit / debt.</p>
      </main>
    );
  }

  const body = (
    <div className="space-y-4">
      <p className="text-xs text-gray-500">Cash in · transfer in · credit given · pay off debt — one book.</p>

      <div className="grid grid-cols-2 gap-2">
        <Stat label="Cash today" value={todayCash} />
        <Stat label="Transfer today" value={todayTransfer} />
        <Stat label="Credit given today" value={todayCredit} tone="amber" />
        <Stat label="Debt collected today" value={todayCollected} tone="green" />
      </div>

      <div className="rounded-2xl bg-white border p-4 shadow-sm">
        <p className="text-[11px] text-gray-500 font-semibold uppercase">Still owed</p>
        <p className="text-2xl font-bold text-navy mt-1">₦{totalDebt.toLocaleString()}</p>
      </div>

      {loading && <p className="text-sm text-gray-500">Loading…</p>}
      <ul className="space-y-2">
        {rows.map((r) => (
          <li key={r.customer_id} className="rounded-xl bg-white border px-4 py-3 flex justify-between">
            <div>
              <p className="text-sm font-semibold text-navy">{r.name}</p>
              {r.phone && <p className="text-[11px] text-gray-500">{r.phone}</p>}
            </div>
            <p className="text-sm font-bold text-amber-700">₦{r.balance.toLocaleString()}</p>
          </li>
        ))}
        {!loading && rows.length === 0 && (
          <p className="text-sm text-gray-500">No open balances.</p>
        )}
      </ul>

      <form onSubmit={recordPayment} className="rounded-2xl bg-white border p-4 space-y-2 shadow-sm">
        <p className="text-sm font-semibold text-navy">Pay off debt</p>
        <select
          value={payCustomerId}
          onChange={(e) => setPayCustomerId(e.target.value)}
          required
          className="w-full rounded-xl border px-3 py-2 text-sm bg-white"
        >
          <option value="">Customer</option>
          {customers.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
          {rows.filter((r) => !customers.some((c) => c.id === r.customer_id)).map((r) => (
            <option key={r.customer_id} value={r.customer_id}>{r.name}</option>
          ))}
        </select>
        <input
          type="number"
          value={payAmount}
          onChange={(e) => setPayAmount(e.target.value)}
          placeholder="Amount ₦"
          required
          className="w-full rounded-xl border px-3 py-2 text-sm"
        />
        <div className="flex gap-2">
          <button type="button" onClick={() => setPayMethod("cash")} className={`flex-1 rounded-xl py-2 text-sm font-semibold ${payMethod === "cash" ? "bg-navy text-white" : "border"}`}>Cash</button>
          <button type="button" onClick={() => setPayMethod("transfer")} className={`flex-1 rounded-xl py-2 text-sm font-semibold ${payMethod === "transfer" ? "bg-navy text-white" : "border"}`}>Transfer</button>
        </div>
        <button type="submit" className="w-full rounded-xl bg-navy text-white py-2.5 text-sm font-semibold">
          Record collection
        </button>
      </form>

      <form onSubmit={addCustomer} className="rounded-2xl bg-white border p-4 space-y-2 shadow-sm">
        <p className="text-sm font-semibold text-navy">Add customer</p>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Name" required className="w-full rounded-xl border px-3 py-2 text-sm" />
        <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Phone" className="w-full rounded-xl border px-3 py-2 text-sm" />
        <button type="submit" className="w-full rounded-xl border border-navy text-navy py-2.5 text-sm font-semibold">Save customer</button>
      </form>

      {error && <p className="text-sm text-red-600">{error}</p>}
      {msg && <p className="text-sm text-emerald-700">{msg}</p>}
    </div>
  );

  return (
    <>
      <main className="md:hidden min-h-screen app-mesh pb-24">
        <header className="bg-navy text-white px-4 py-3">
          <div className="max-w-lg mx-auto">
            <div className="flex justify-between"><BackButton light /><ShopSwitcher light /></div>
            <div className="flex items-center gap-2 mt-2">
              <BrandMark size="sm" />
              <div>
                <p className="text-[10px] text-gold font-semibold">💰 MONEY</p>
                <h1 className="font-semibold text-sm">{shopName}</h1>
              </div>
            </div>
          </div>
        </header>
        <div className="max-w-lg mx-auto px-4 pt-4">{body}</div>
        <BottomNav role={role} />
      </main>
      <div className="hidden md:flex min-h-screen bg-[#E8ECF2]">
        <DeskSidebar shopName={shopName} role={role} />
        <div className="flex-1 flex flex-col min-w-0">
          <header className="h-14 bg-white border-b flex items-center justify-between px-8">
            <div className="flex items-center gap-4">
              <BackButton />
              <div>
                <h1 className="text-sm font-semibold text-navy">💰 Money</h1>
                <p className="text-xs text-gray-500">Cash · transfer · credit · collections</p>
              </div>
            </div>
            <ShopSwitcher />
          </header>
          <div className="p-8 max-w-lg">{body}</div>
        </div>
      </div>
    </>
  );
}

function Stat({ label, value, tone }: { label: string; value: number; tone?: string }) {
  const color =
    tone === "amber" ? "text-amber-700" : tone === "green" ? "text-emerald-700" : "text-navy";
  return (
    <div className="rounded-xl bg-white border p-3 shadow-sm">
      <p className="text-[10px] text-gray-500 font-semibold uppercase">{label}</p>
      <p className={`text-lg font-bold mt-0.5 ${color}`}>₦{value.toLocaleString()}</p>
    </div>
  );
}
