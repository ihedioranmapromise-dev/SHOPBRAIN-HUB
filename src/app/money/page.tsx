"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { BrandMark } from "@/components/BrandMark";
import { BottomNav } from "@/components/BottomNav";
import { BackButton } from "@/components/BackButton";
import { DeskSidebar } from "@/components/DeskSidebar";
import { ShopSwitcher } from "@/components/ShopSwitcher";
import { OperatorGate } from "@/components/OperatorGate";
import { useShop } from "@/lib/shop-context";
import { useOperator } from "@/lib/operator-context";

type Customer = { id: string; name: string; phone: string | null };

type DebtRow = {
  customer_id: string;
  name: string;
  phone: string | null;
  balance: number;
};

export default function MoneyPage() {
  const { active, tick, userId } = useShop();
  const { operatorLabel } = useOperator();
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
  const [cashPay, setCashPay] = useState("");
  const [transferPay, setTransferPay] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const today = new Date().toISOString().slice(0, 10);

  const selectedBalance = useMemo(() => {
    const r = rows.find((x) => x.customer_id === payCustomerId);
    return r?.balance ?? 0;
  }, [rows, payCustomerId]);

  const cashN = Number(cashPay) || 0;
  const transferN = Number(transferPay) || 0;
  const payTotal = cashN + transferN;
  const overpay = selectedBalance > 0 && payTotal > selectedBalance + 0.009;
  const underNote =
    selectedBalance > 0 && payTotal > 0 && payTotal < selectedBalance - 0.009
      ? selectedBalance - payTotal
      : 0;

  async function load() {
    if (!shopId) return;
    setLoading(true);
    const supabase = createClient();

    const { data: cust } = await supabase
      .from("customers")
      .select("id, name, phone")
      .eq("shop_id", shopId)
      .order("name");
    setCustomers((cust as Customer[]) ?? []);

    const { data: sales } = await supabase
      .from("sales")
      .select(
        "customer_id, customer_name, balance_due, cash_amount, transfer_amount, amount_paid, created_at, voided"
      )
      .eq("shop_id", shopId);

    let cash = 0;
    let transfer = 0;
    let credit = 0;
    for (const s of sales ?? []) {
      if (s.voided) continue;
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
      .select("customer_id, amount, created_at, cash_amount, transfer_amount")
      .eq("shop_id", shopId);

    let collected = 0;
    for (const p of payments ?? []) {
      if ((p.created_at || "").slice(0, 10) === today) collected += Number(p.amount || 0);
    }
    setTodayCollected(collected);

    const bal = new Map<string, { name: string; phone: string | null; balance: number }>();
    for (const s of sales ?? []) {
      if (s.voided) continue;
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
      setError(err.message);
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
    if (payTotal <= 0) {
      setError("Enter cash and/or transfer amount");
      return;
    }
    if (overpay) {
      setError(
        `Amount ₦${payTotal.toLocaleString()} is more than debt ₦${selectedBalance.toLocaleString()}. Fix the amounts.`
      );
      return;
    }
    setError(null);
    const amount = payTotal;
    const supabase = createClient();
    const { error: err } = await supabase.from("debt_payments").insert({
      shop_id: shopId,
      customer_id: payCustomerId,
      amount,
      cash_amount: cashN,
      transfer_amount: transferN,
      created_by: userId,
      note: `Pay-off · cash ₦${cashN} · transfer ₦${transferN} · by ${operatorLabel}`,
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

    let leftCash = cashN;
    let leftTransfer = transferN;
    for (const s of openSales ?? []) {
      if (leftCash + leftTransfer <= 0) break;
      let due = Number(s.balance_due);
      let applyCash = Math.min(due, leftCash);
      due -= applyCash;
      leftCash -= applyCash;
      let applyTransfer = Math.min(due, leftTransfer);
      leftTransfer -= applyTransfer;
      const apply = applyCash + applyTransfer;
      if (apply <= 0) continue;
      await supabase
        .from("sales")
        .update({
          balance_due: Number(s.balance_due) - apply,
          amount_paid: Number(s.amount_paid || 0) + apply,
          cash_amount: Number(s.cash_amount || 0) + applyCash,
          transfer_amount: Number(s.transfer_amount || 0) + applyTransfer,
        })
        .eq("id", s.id);
    }

    setCashPay("");
    setTransferPay("");
    setMsg(
      underNote > 0
        ? `Collected ₦${amount.toLocaleString()}. Still owed ₦${underNote.toLocaleString()}.`
        : `Debt cleared · ₦${amount.toLocaleString()} (cash + transfer)`
    );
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
        <p className="text-sm text-navy">No Money access.</p>
      </main>
    );
  }

  const body = (
    <div className="space-y-4 page-shell">
      <p className="text-xs text-gray-500">This location only · {operatorLabel}</p>

      <div className="grid grid-cols-2 gap-2">
        <Stat label="Cash today" value={todayCash} />
        <Stat label="Transfer today" value={todayTransfer} />
        <Stat label="Credit given today" value={todayCredit} tone="amber" />
        <Stat label="Debt collected today" value={todayCollected} tone="green" />
      </div>

      <div className="card-lift p-4">
        <p className="text-[11px] text-gray-500 font-semibold uppercase">Still owed</p>
        <p className="text-2xl font-bold text-navy mt-1">₦{totalDebt.toLocaleString()}</p>
      </div>

      {loading && <p className="text-sm text-gray-500">Loading…</p>}
      <ul className="space-y-2">
        {rows.map((r) => (
          <li key={r.customer_id} className="card-lift px-4 py-3 flex justify-between">
            <div>
              <p className="text-sm font-semibold text-navy">{r.name}</p>
              {r.phone && <p className="text-[11px] text-gray-500">{r.phone}</p>}
            </div>
            <p className="text-sm font-bold text-amber-700">₦{r.balance.toLocaleString()}</p>
          </li>
        ))}
        {!loading && rows.length === 0 && (
          <p className="text-sm text-gray-500">No open balances in this shop.</p>
        )}
      </ul>

      <form onSubmit={recordPayment} className="card-lift p-4 space-y-2">
        <p className="text-sm font-semibold text-navy">Pay off debt</p>
        <select
          value={payCustomerId}
          onChange={(e) => setPayCustomerId(e.target.value)}
          required
          className="w-full rounded-xl border px-3 py-2 text-sm bg-white"
        >
          <option value="">Customer</option>
          {rows.map((r) => (
            <option key={r.customer_id} value={r.customer_id}>
              {r.name} — ₦{r.balance.toLocaleString()}
            </option>
          ))}
        </select>
        {payCustomerId && (
          <p className="text-xs text-gray-500">
            Balance due: <strong>₦{selectedBalance.toLocaleString()}</strong>
          </p>
        )}
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="text-[11px] font-semibold text-gray-500">Cash ₦</label>
            <input
              value={cashPay}
              onChange={(e) => setCashPay(e.target.value)}
              className="w-full rounded-xl border px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="text-[11px] font-semibold text-gray-500">Transfer ₦</label>
            <input
              value={transferPay}
              onChange={(e) => setTransferPay(e.target.value)}
              className="w-full rounded-xl border px-3 py-2 text-sm"
            />
          </div>
        </div>
        <div className="rounded-xl bg-gray-50 px-3 py-2 text-xs space-y-1">
          <div className="flex justify-between">
            <span>Paying now</span>
            <span className="font-semibold">₦{payTotal.toLocaleString()}</span>
          </div>
          {overpay && (
            <p className="text-red-600 font-semibold">
              Over debt by ₦{(payTotal - selectedBalance).toLocaleString()} — not allowed
            </p>
          )}
          {!overpay && underNote > 0 && (
            <p className="text-amber-700">After this, still owed ₦{underNote.toLocaleString()}</p>
          )}
          {!overpay && payTotal > 0 && underNote === 0 && selectedBalance > 0 && (
            <p className="text-emerald-700 font-semibold">Matches debt — will clear</p>
          )}
        </div>
        <button
          type="submit"
          disabled={overpay || payTotal <= 0}
          className="w-full rounded-xl bg-navy text-white py-2.5 text-sm font-semibold disabled:opacity-50"
        >
          Record collection
        </button>
      </form>

      <form onSubmit={addCustomer} className="card-lift p-4 space-y-2">
        <p className="text-sm font-semibold text-navy">Add customer</p>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Name" required className="w-full rounded-xl border px-3 py-2 text-sm" />
        <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Phone" className="w-full rounded-xl border px-3 py-2 text-sm" />
        <button type="submit" className="w-full rounded-xl border border-navy text-navy py-2.5 text-sm font-semibold">
          Save customer
        </button>
      </form>

      {error && <p className="text-sm text-red-600">{error}</p>}
      {msg && <p className="text-sm text-emerald-700">{msg}</p>}
    </div>
  );

  return (
    <OperatorGate>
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
                <p className="text-xs text-gray-500">Cash + transfer collections · no silent overpay</p>
              </div>
            </div>
            <ShopSwitcher />
          </header>
          <div className="p-8 max-w-lg">{body}</div>
        </div>
      </div>
    </OperatorGate>
  );
}

function Stat({ label, value, tone }: { label: string; value: number; tone?: string }) {
  const color =
    tone === "amber" ? "text-amber-700" : tone === "green" ? "text-emerald-700" : "text-navy";
  return (
    <div className="card-lift p-3">
      <p className="text-[10px] text-gray-500 font-semibold uppercase">{label}</p>
      <p className={`text-lg font-bold mt-0.5 ${color}`}>₦{value.toLocaleString()}</p>
    </div>
  );
}
