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
      <section aria-label="Expense summary" className="navy-panel relative overflow-hidden rounded-[2rem] p-5 shadow-raised md:p-7">
        <div className="pointer-events-none absolute -right-16 -top-24 h-56 w-56 rounded-full bg-brass/25 blur-3xl" aria-hidden />
        <p className="relative text-[11px] font-semibold uppercase tracking-[0.18em] text-brass">Room & property expenses</p>
        <div className="relative mt-4 grid grid-cols-3 gap-4 max-sm:grid-cols-1">
          <div><p className="text-sm text-white/65">{month ? monthLabel(month) : "Shown below"}</p><p className="mt-1 font-display text-4xl text-brass">{money(total)}</p></div>
          <div><p className="text-sm text-white/65">This month</p><p className="mt-1 font-display text-4xl">{money(monthTotal)}</p></div>
          <div><p className="text-sm text-white/65">All time</p><p className="mt-1 font-display text-4xl">{money(allTotal)}</p></div>
        </div>
      </section>

      <div className="mt-5 flex flex-wrap gap-2">
        <button type="button" onClick={() => { resetForm(); setShowForm((v) => !v); }} className={btnDark}><Plus size={17} aria-hidden /> Add expense</button>
        <a href={`/admin/expenses/export${month ? `?m=${month}` : ""}`} className={btnLight}><Download size={16} aria-hidden /> Export CSV{month ? ` (${monthLabel(month)})` : ""}</a>
      </div>

      {error && <p role="alert" className="mt-4 rounded-2xl bg-rust-soft px-4 py-3 text-rust">{error}</p>}

      {showForm && (
        <form onSubmit={(e) => { e.preventDefault(); submit(); }} className="mt-4 grid gap-3 rounded-[1.75rem] border border-brass/40 bg-gradient-to-b from-white to-[#fdfbf6] p-4 shadow-card md:grid-cols-3 md:p-5">
          <p className="font-display text-3xl md:col-span-3">{editing ? "Edit expense" : "Add expense"}</p>
          <label className="block text-sm font-medium">Date<input required type="date" max={today} value={date} onChange={(e) => setDate(e.target.value)} className={`${field} mt-1.5`} /></label>
          <label className="block text-sm font-medium">What was it for?<select value={formCategory} onChange={(e) => setFormCategory(e.target.value)} className={`${field} mt-1.5`}>{EXPENSE_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></label>
          <label className="block text-sm font-medium">Room<select value={formRoomId} onChange={(e) => setFormRoomId(e.target.value)} className={`${field} mt-1.5`}><option value="">Whole property</option>{rooms.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select></label>
          <label className="block text-sm font-medium">Amount ₹<input required type="number" min={1} inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="e.g. 1500" className={`${field} mt-1.5`} /></label>
          <label className="block text-sm font-medium">Paid to <span className="font-normal text-slate">(optional)</span><input value={paidTo} onChange={(e) => setPaidTo(e.target.value)} placeholder="e.g. plumber, electricity bill" className={`${field} mt-1.5`} /></label>
          <label className="block text-sm font-medium">Paid by<select value={method} onChange={(e) => setMethod(e.target.value)} className={`${field} mt-1.5`}>{PAYMENT_METHODS.map((m) => <option key={m}>{m}</option>)}</select></label>
          <label className="block text-sm font-medium md:col-span-2">Note <span className="font-normal text-slate">(optional)</span><input value={note} onChange={(e) => setNote(e.target.value)} placeholder="What was repaired or bought?" className={`${field} mt-1.5`} /></label>
          <div className="flex items-end gap-2">
            <button disabled={pending} className={`${btnDark} flex-1`}>{pending ? "Saving…" : editing ? "Save expense" : "Save expense"}</button>
            <button type="button" onClick={() => { resetForm(); setShowForm(false); }} className={btnLight}>Cancel</button>
          </div>
        </form>
      )}

      <div className="mt-5 grid gap-3 md:grid-cols-[1fr_11rem_11rem_11rem]">
        <div className="relative">
          <Search size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate" aria-hidden />
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search expenses" aria-label="Search expenses" className="w-full rounded-full border border-line bg-white py-3 pl-11 pr-4 text-base shadow-card focus:border-brass focus:outline-none focus:ring-4 focus:ring-brass/25" />
        </div>
        <label className="flex items-center gap-2 rounded-full border border-line bg-white px-4 py-2 shadow-card"><span className="text-sm text-slate">Month</span><input type="month" value={month} onChange={(e) => setMonth(e.target.value)} aria-label="Filter by month" className="min-w-0 flex-1 bg-transparent text-base outline-none" /></label>
        <select value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Filter by category" className="min-h-12 rounded-full border border-line bg-white px-4 text-base shadow-card"><option value="">All categories</option>{EXPENSE_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select>
        <select value={roomId} onChange={(e) => setRoomId(e.target.value)} aria-label="Filter by room" className="min-h-12 rounded-full border border-line bg-white px-4 text-base shadow-card"><option value="">All rooms</option><option value="property">Whole property</option>{rooms.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select>
      </div>
      {(month || category || roomId || q) && (
        <button type="button" onClick={() => { setMonth(""); setCategory(""); setRoomId(""); setQ(""); }} className="mt-3 text-sm font-medium underline underline-offset-4">Show all expenses</button>
      )}

      {(byCategory.length > 0 || byRoom.length > 0) && (
        <section className="mt-5 grid gap-4 md:grid-cols-2">
          <div className="rounded-[1.75rem] border border-line/80 bg-white p-5 shadow-card">
            <h2 className="text-2xl">By category</h2>
            <ul className="mt-4 space-y-3">{byCategory.map((x) => <li key={x.label}><div className="mb-1 flex justify-between gap-3 text-sm"><span className="font-medium">{x.label}</span><span className="text-slate">{money(x.amount)}</span></div><Bar value={x.amount} max={maxCategory} tone="gold" /></li>)}</ul>
          </div>
          <div className="rounded-[1.75rem] border border-line/80 bg-white p-5 shadow-card">
            <h2 className="text-2xl">By room</h2>
            <ul className="mt-3 divide-y divide-line/70">{byRoom.map((x) => <li key={x.label} className="flex justify-between gap-3 py-2.5 text-sm"><span className="font-medium">{x.label}</span><span className="text-slate">{money(x.amount)}</span></li>)}</ul>
          </div>
        </section>
      )}

      <div className="mt-5">
        {rows.length === 0 ? (
          <EmptyState title="No expenses here" text="Log repairs, housekeeping, utilities and supplies here so the real cost of each room stays visible.">
            <button type="button" onClick={() => setShowForm(true)} className={btnDark}><ReceiptText size={17} aria-hidden /> Add the first expense</button>
          </EmptyState>
        ) : (
          <ul className="space-y-3">
            {rows.map((e) => (
              <li key={e.id} className="rounded-[1.75rem] border border-line/80 bg-gradient-to-b from-white to-[#fdfbf6] p-4 shadow-card md:p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-semibold">{e.category} <span className="font-normal text-slate">· {roomName(e.roomId)}</span></p>
                    <p className="mt-1 text-sm text-slate">{fmtDate(e.date, "day")} · {e.method}{e.paidTo ? ` · paid to ${e.paidTo}` : ""}</p>
                    {e.note && <p className="mt-1 text-sm text-slate">{e.note}</p>}
                  </div>
                  <p className="font-display text-3xl">{money(e.amount)}</p>
                </div>
                <div className="mt-3 flex gap-2">
                  <button type="button" onClick={() => openEdit(e)} className="inline-flex min-h-10 items-center gap-1 rounded-full border border-line bg-white px-3 text-sm font-medium"><Pencil size={14} aria-hidden /> Edit</button>
                  <button type="button" disabled={pending} onClick={() => remove(e)} className="inline-flex min-h-10 items-center gap-1 rounded-full border border-line bg-white px-3 text-sm font-medium text-rust"><Trash2 size={14} aria-hidden /> Delete</button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
