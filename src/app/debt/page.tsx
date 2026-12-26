"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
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

export default function DebtPage() {
  const router = useRouter();
  const { active, tick } = useShop();
  const shopId = active?.shop_id ?? null;
  const shopName = active?.shop.name ?? "Shop";
  const role = active?.role ?? "staff";
  const canCredit = active?.role === "owner" || !!active?.permissions.credit;

  const [rows, setRows] = useState<DebtRow[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [payCustomerId, setPayCustomerId] = useState("");
  const [payAmount, setPayAmount] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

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
      .select("customer_id, customer_name, balance_due")
      .eq("shop_id", shopId)
      .gt("balance_due", 0);

    const { data: payments } = await supabase
      .from("debt_payments")
      .select("customer_id, amount")
      .eq("shop_id", shopId);

    const bal = new Map<string, { name: string; phone: string | null; balance: number }>();

    for (const s of sales ?? []) {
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
      const key = p.customer_id;
      const prev = bal.get(key);
      if (prev) prev.balance -= Number(p.amount || 0);
    }

    // Enrich names from customers table
    for (const c of cust ?? []) {
      const prev = bal.get(c.id);
      if (prev) {
        prev.name = c.name;
        prev.phone = c.phone;
      }
    }

    const list: DebtRow[] = Array.from(bal.entries())
      .map(([customer_id, v]) => ({
        customer_id,
        name: v.name,
        phone: v.phone,
        balance: Math.max(0, Math.round(v.balance * 100) / 100),
      }))
      .filter((r) => r.balance > 0)
      .sort((a, b) => b.balance - a.balance);

    setRows(list);
    setLoading(false);
  }

  useEffect(() => {
    if (!active) return;
    if (!canCredit) return;
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shopId, tick, canCredit]);

  async function addCustomer(e: React.FormEvent) {
    e.preventDefault();
    if (!shopId || !name.trim()) return;
    setError(null);
    const supabase = createClient();
    const { error: err } = await supabase.from("customers").insert({
      shop_id: shopId,
      name: name.trim(),
      phone: phone.trim() || null,
    });
    if (err) {
      setError(
        err.message.includes("customers")
          ? "Run migrate_v4_inventory_debt.sql in Supabase SQL Editor."
          : err.message
      );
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
    const {
      data: { user },
    } = await supabase.auth.getUser();

    const { error: err } = await supabase.from("debt_payments").insert({
      shop_id: shopId,
      customer_id: payCustomerId,
      amount,
      created_by: user?.id ?? null,
      note: "Payment on account",
    });

    if (err) {
      setError(err.message);
      return;
    }

    // Reduce balances on oldest credit sales
    const { data: openSales } = await supabase
      .from("sales")
      .select("id, balance_due")
      .eq("shop_id", shopId)
      .eq("customer_id", payCustomerId)
      .gt("balance_due", 0)
      .order("created_at", { ascending: true });

    let left = amount;
    for (const s of openSales ?? []) {
      if (left <= 0) break;
      const due = Number(s.balance_due);
      const apply = Math.min(due, left);
      await supabase
        .from("sales")
        .update({
          balance_due: due - apply,
          amount_paid: undefined, // leave historical paid; only balance shrinks
        })
        .eq("id", s.id);
      // Fix amount_paid increase
      await supabase.rpc; // no-op placeholder avoided
      const { data: saleRow } = await supabase
        .from("sales")
        .select("amount_paid")
        .eq("id", s.id)
        .single();
      await supabase
        .from("sales")
        .update({
          balance_due: due - apply,
          amount_paid: Number(saleRow?.amount_paid || 0) + apply,
        })
        .eq("id", s.id);
      left -= apply;
    }

    setPayAmount("");
    setMsg(`Recorded ₦${amount.toLocaleString()} payment`);
    await load();
  }

  const totalDebt = useMemo(
    () => rows.reduce((s, r) => s + r.balance, 0),
    [rows]
  );

  if (!active) {
    return (
      <main className="min-h-screen flex items-center justify-center text-sm text-gray-500">
        Loading…
      </main>
    );
  }

  if (!canCredit) {
    return (
      <main className="min-h-screen app-mesh flex items-center justify-center px-4">
        <div className="max-w-sm bg-white rounded-2xl p-6 text-center">
          <p className="text-sm font-semibold text-navy">No debt access</p>
          <p className="text-xs text-gray-500 mt-2">Owner can enable Credit / debt for your account.</p>
        </div>
      </main>
    );
  }

  const body = (
    <div className="space-y-4">
      <div className="rounded-2xl bg-white border border-gray-100 p-4 shadow-sm">
        <p className="text-[11px] text-gray-500 font-semibold uppercase">Outstanding debt</p>
        <p className="text-2xl font-bold text-navy mt-1">₦{totalDebt.toLocaleString()}</p>
      </div>

      {loading && <p className="text-sm text-gray-500">Loading…</p>}
      {!loading && rows.length === 0 && (
        <p className="text-sm text-gray-500">No open customer balances.</p>
      )}
      <ul className="space-y-2">
        {rows.map((r) => (
          <li
            key={r.customer_id}
            className="rounded-xl bg-white border border-gray-100 px-4 py-3 flex justify-between"
          >
            <div>
              <p className="text-sm font-semibold text-navy">{r.name}</p>
              {r.phone && <p className="text-[11px] text-gray-500">{r.phone}</p>}
            </div>
            <p className="text-sm font-bold text-amber-700">₦{r.balance.toLocaleString()}</p>
          </li>
        ))}
      </ul>

      <form onSubmit={addCustomer} className="rounded-2xl bg-white border p-4 space-y-2 shadow-sm">
        <p className="text-sm font-semibold text-navy">Add customer</p>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Name"
          required
          className="w-full rounded-xl border px-3 py-2 text-sm"
        />
        <input
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="Phone"
          className="w-full rounded-xl border px-3 py-2 text-sm"
        />
        <button type="submit" className="w-full rounded-xl bg-navy text-white py-2.5 text-sm font-semibold">
          Save customer
        </button>
      </form>

      <form onSubmit={recordPayment} className="rounded-2xl bg-white border p-4 space-y-2 shadow-sm">
        <p className="text-sm font-semibold text-navy">Record payment on account</p>
        <select
          value={payCustomerId}
          onChange={(e) => setPayCustomerId(e.target.value)}
          className="w-full rounded-xl border px-3 py-2 text-sm bg-white"
          required
        >
          <option value="">Select customer</option>
          {customers.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
          {rows
            .filter((r) => !customers.some((c) => c.id === r.customer_id))
            .map((r) => (
              <option key={r.customer_id} value={r.customer_id}>
                {r.name} (from sales)
              </option>
            ))}
        </select>
        <input
          type="number"
          value={payAmount}
          onChange={(e) => setPayAmount(e.target.value)}
          placeholder="Amount ₦"
          className="w-full rounded-xl border px-3 py-2 text-sm"
          required
        />
        <button type="submit" className="w-full rounded-xl bg-navy text-white py-2.5 text-sm font-semibold">
          Record payment
        </button>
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
            <div className="flex justify-between">
              <BackButton light />
              <ShopSwitcher light />
            </div>
            <div className="flex items-center gap-2 mt-2">
              <BrandMark size="sm" />
              <div>
                <p className="text-[10px] text-gold font-semibold">📒 DEBT</p>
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
                <h1 className="text-sm font-semibold text-navy">📒 Debt book</h1>
                <p className="text-xs text-gray-500">Customers · balances · collections</p>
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
