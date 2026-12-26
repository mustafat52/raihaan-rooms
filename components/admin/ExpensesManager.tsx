"use client";

import { useMemo, useState, useTransition } from "react";
import { Download, Pencil, Plus, ReceiptText, Search, Trash2 } from "lucide-react";
import { deleteExpense, saveExpense } from "@/app/admin/actions";
import { fmtDate, money, monthLabel } from "@/lib/time";
import { EXPENSE_CATEGORIES, PAYMENT_METHODS, type Expense } from "@/lib/types";
import { Bar, EmptyState, btnDark, btnLight, field } from "./Bits";

export default function ExpensesManager({
  expenses,
  rooms,
  today,
}: {
  expenses: Expense[];
  rooms: { id: string; name: string }[];
  today: string;
}) {
  const thisMonth = today.slice(0, 7);
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("");
  const [roomId, setRoomId] = useState("");
  const [month, setMonth] = useState(thisMonth);
  const [showForm, setShowForm] = useState(expenses.length === 0);
  const [editing, setEditing] = useState<Expense | null>(null);
  const [date, setDate] = useState(today);
  const [formCategory, setFormCategory] = useState<string>(EXPENSE_CATEGORIES[0]);
  const [formRoomId, setFormRoomId] = useState("");
  const [amount, setAmount] = useState("");
  const [paidTo, setPaidTo] = useState("");
  const [method, setMethod] = useState<string>("Cash");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  const roomName = (id: string | null) => (id ? rooms.find((r) => r.id === id)?.name ?? id : "Whole property");
  const rows = useMemo(() => {
    const term = q.trim().toLowerCase();
    return expenses
      .filter((e) => !month || e.date.startsWith(month))
      .filter((e) => !category || e.category === category)
      .filter((e) => !roomId || (roomId === "property" ? e.roomId === null : e.roomId === roomId))
      .filter((e) => !term || `${e.category} ${roomName(e.roomId)} ${e.paidTo} ${e.note} ${e.method}`.toLowerCase().includes(term));
    // roomName is derived from stable props for this render
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [expenses, q, category, roomId, month, rooms]);

  const total = rows.reduce((s, e) => s + e.amount, 0);
  const monthTotal = expenses.filter((e) => e.date.startsWith(thisMonth)).reduce((s, e) => s + e.amount, 0);
  const allTotal = expenses.reduce((s, e) => s + e.amount, 0);
  const byCategory = EXPENSE_CATEGORIES.map((c) => ({ label: c, amount: rows.filter((e) => e.category === c).reduce((s, e) => s + e.amount, 0) })).filter((x) => x.amount > 0).sort((a, b) => b.amount - a.amount);
  const byRoom = [...rooms.map((r) => ({ label: r.name, amount: rows.filter((e) => e.roomId === r.id).reduce((s, e) => s + e.amount, 0) })), { label: "Whole property", amount: rows.filter((e) => e.roomId === null).reduce((s, e) => s + e.amount, 0) }].filter((x) => x.amount > 0).sort((a, b) => b.amount - a.amount);
  const maxCategory = Math.max(...byCategory.map((x) => x.amount), 1);

  function resetForm() {
    setEditing(null);
    setDate(today);
    setFormCategory(EXPENSE_CATEGORIES[0]);
    setFormRoomId("");
    setAmount("");
    setPaidTo("");
    setMethod("Cash");
    setNote("");
  }

  function openEdit(e: Expense) {
    setError("");
    setEditing(e);
    setShowForm(true);
    setDate(e.date);
    setFormCategory(e.category);
    setFormRoomId(e.roomId ?? "");
    setAmount(String(e.amount));
    setPaidTo(e.paidTo);
    setMethod(e.method);
    setNote(e.note);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function submit() {
    setError("");
    start(async () => {
      const r = await saveExpense({
        id: editing?.id,
        date,
        category: formCategory,
        roomId: formRoomId || null,
        amount: Number(amount),
        paidTo,
        method,
        note,
      });
      if (!r.ok) return setError(r.error);
      resetForm();
      setShowForm(false);
      if (month && !date.startsWith(month)) setMonth(date.slice(0, 7));
    });
  }

  function remove(e: Expense) {
    if (!confirm(`Delete this ${money(e.amount)} expense (${e.category})?`)) return;
    setError("");
    start(async () => {
      const r = await deleteExpense(e.id);
      if (!r.ok) setError(r.error);
      if (editing?.id === e.id) { resetForm(); setShowForm(false); }
    });
  }

  return (
    <div>
      <section aria-label="Expense summary" className="overflow-hidden rounded-lg border border-[#d9d1bf] bg-[#fffdf7]">
        <p className="border-b border-[#e3dbc8] px-4 py-2.5 text-xs font-bold uppercase tracking-[0.09em] text-[#5f6459]">Room & property expenses</p>
        <dl className="grid grid-cols-3 divide-x divide-[#e3dbc8] max-sm:grid-cols-1 max-sm:divide-x-0 max-sm:[&>*+*]:border-t max-sm:[&>*+*]:border-[#e3dbc8]">
          <div className="px-4 py-3.5"><dt className="text-xs font-semibold text-[#5f6459]">{month ? monthLabel(month) : "Shown below"}</dt><dd className="mt-1 text-2xl font-semibold tabular-nums">{money(total)}</dd></div>
          <div className="px-4 py-3.5"><dt className="text-xs font-semibold text-[#5f6459]">This month</dt><dd className="mt-1 text-2xl font-semibold tabular-nums">{money(monthTotal)}</dd></div>
          <div className="px-4 py-3.5"><dt className="text-xs font-semibold text-[#5f6459]">All time</dt><dd className="mt-1 text-2xl font-semibold tabular-nums">{money(allTotal)}</dd></div>
        </dl>
      </section>

      <div className="mt-5 flex flex-wrap gap-2">
        <button type="button" onClick={() => { resetForm(); setShowForm((v) => !v); }} className={btnDark}><Plus size={17} aria-hidden /> Add expense</button>
        <a href={`/admin/expenses/export${month ? `?m=${month}` : ""}`} className={btnLight}><Download size={16} aria-hidden /> Export CSV{month ? ` (${monthLabel(month)})` : ""}</a>
      </div>

      {error && <p role="alert" className="mt-4 rounded-lg border border-[#d8a99d] bg-[#f7e9e4] px-4 py-3 text-[#8f3d31]">{error}</p>}

      {showForm && (
        <form onSubmit={(e) => { e.preventDefault(); submit(); }} className="mt-4 grid gap-3 rounded-lg border border-[#d9d1bf] bg-[#fffdf7] p-4 md:grid-cols-3">
          <p className="text-base font-semibold md:col-span-3">{editing ? "Edit expense" : "Add expense"}</p>
          <label className="block text-sm font-medium">Date<input required type="date" max={today} value={date} onChange={(e) => setDate(e.target.value)} className={`${field} mt-1.5`} /></label>
          <label className="block text-sm font-medium">What was it for?<select value={formCategory} onChange={(e) => setFormCategory(e.target.value)} className={`${field} mt-1.5`}>{EXPENSE_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></label>
          <label className="block text-sm font-medium">Room<select value={formRoomId} onChange={(e) => setFormRoomId(e.target.value)} className={`${field} mt-1.5`}><option value="">Whole property</option>{rooms.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select></label>
          <label className="block text-sm font-medium">Amount ₹<input required type="number" min={1} inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="e.g. 1500" className={`${field} mt-1.5`} /></label>
          <label className="block text-sm font-medium">Paid to <span className="font-normal text-[#5f6459]">(optional)</span><input value={paidTo} onChange={(e) => setPaidTo(e.target.value)} placeholder="e.g. plumber, electricity bill" className={`${field} mt-1.5`} /></label>
          <label className="block text-sm font-medium">Paid by<select value={method} onChange={(e) => setMethod(e.target.value)} className={`${field} mt-1.5`}>{PAYMENT_METHODS.map((m) => <option key={m}>{m}</option>)}</select></label>
          <label className="block text-sm font-medium md:col-span-2">Note <span className="font-normal text-[#5f6459]">(optional)</span><input value={note} onChange={(e) => setNote(e.target.value)} placeholder="What was repaired or bought?" className={`${field} mt-1.5`} /></label>
          <div className="flex items-end gap-2">
            <button disabled={pending} className={`${btnDark} flex-1`}>{pending ? "Saving…" : editing ? "Save expense" : "Save expense"}</button>
            <button type="button" onClick={() => { resetForm(); setShowForm(false); }} className={btnLight}>Cancel</button>
          </div>
        </form>
      )}

      <div className="ops-toolbar mt-4 md:grid md:grid-cols-[1fr_11rem_11rem_11rem]">
        <div className="relative">
          <Search size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#7a7e72]" aria-hidden />
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search expenses" aria-label="Search expenses" className="min-h-11 w-full rounded-lg border border-[#c9bfa6] bg-white py-2.5 pl-10 pr-3 text-base focus:border-[#3d5c40] focus:outline-none focus:ring-2 focus:ring-[#3d5c40]/25" />
        </div>
        <label className="flex min-h-11 items-center gap-2 rounded-lg border border-[#c9bfa6] bg-white px-3 py-1.5"><span className="text-sm font-medium text-[#5f6459]">Month</span><input type="month" value={month} onChange={(e) => setMonth(e.target.value)} aria-label="Filter by month" className="min-w-0 flex-1 bg-transparent text-base outline-none" /></label>
        <select value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Filter by category" className="min-h-11 rounded-lg border border-[#c9bfa6] bg-white px-3 text-base"><option value="">All categories</option>{EXPENSE_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select>
        <select value={roomId} onChange={(e) => setRoomId(e.target.value)} aria-label="Filter by room" className="min-h-11 rounded-lg border border-[#c9bfa6] bg-white px-3 text-base"><option value="">All rooms</option><option value="property">Whole property</option>{rooms.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select>
      </div>
      {(month || category || roomId || q) && (
        <button type="button" onClick={() => { setMonth(""); setCategory(""); setRoomId(""); setQ(""); }} className="mt-3 text-sm font-medium underline underline-offset-4">Show all expenses</button>
      )}

      {(byCategory.length > 0 || byRoom.length > 0) && (
        <section className="mt-5 grid gap-4 md:grid-cols-2">
          <div className="rounded-lg border border-[#d9d1bf] bg-[#fffdf7] p-4">
            <h2 className="text-base">By category</h2>
            <ul className="mt-4 space-y-3">{byCategory.map((x) => <li key={x.label}><div className="mb-1 flex justify-between gap-3 text-sm"><span className="font-medium">{x.label}</span><span className="text-[#5f6459]">{money(x.amount)}</span></div><Bar value={x.amount} max={maxCategory}  /></li>)}</ul>
          </div>
          <div className="rounded-lg border border-[#d9d1bf] bg-[#fffdf7] p-4">
            <h2 className="text-base">By room</h2>
            <ul className="mt-3 divide-y divide-[#e3dbc8]">{byRoom.map((x) => <li key={x.label} className="flex justify-between gap-3 py-2.5 text-sm"><span className="font-medium">{x.label}</span><span className="text-[#5f6459]">{money(x.amount)}</span></li>)}</ul>
          </div>
        </section>
      )}

      <div className="mt-5">
        {rows.length === 0 ? (
          <EmptyState title="No expenses here" text="Log repairs, housekeeping, utilities and supplies here so the real cost of each room stays visible.">
            <button type="button" onClick={() => setShowForm(true)} className={btnDark}><ReceiptText size={17} aria-hidden /> Add the first expense</button>
          </EmptyState>
        ) : (
          <ul className="ops-register">
            {rows.map((e) => (
              <li key={e.id} className="ops-row bg-[#fffdf7] px-4 py-3.5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-semibold">{e.category} <span className="font-normal text-[#5f6459]">· {roomName(e.roomId)}</span></p>
                    <p className="mt-1 text-sm text-[#5f6459]">{fmtDate(e.date, "day")} · {e.method}{e.paidTo ? ` · paid to ${e.paidTo}` : ""}</p>
                    {e.note && <p className="mt-1 text-sm text-[#5f6459]">{e.note}</p>}
                  </div>
                  <p className="text-lg font-semibold tabular-nums">{money(e.amount)}</p>
                </div>
                <div className="mt-3 flex gap-2">
                  <button type="button" onClick={() => openEdit(e)} className="inline-flex min-h-11 items-center gap-1 rounded-lg border border-[#c9bfa6] bg-white px-3 text-sm font-medium hover:bg-[#faf6ea]"><Pencil size={14} aria-hidden /> Edit</button>
                  <button type="button" disabled={pending} onClick={() => remove(e)} className="inline-flex min-h-11 items-center gap-1 rounded-lg border border-[#c9bfa6] bg-white px-3 text-sm font-medium text-[#8f3d31] hover:bg-[#f7e9e4]"><Trash2 size={14} aria-hidden /> Delete</button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
