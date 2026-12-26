"use client";

import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { BedDouble, CalendarDays, Pencil, Plus, Search, Trash2, Wallet } from "lucide-react";
import { deletePayment, savePayment } from "@/app/admin/actions";
import { paymentSummary, type PaymentStatus } from "@/lib/payments";
import { datePart, fmtDate, money } from "@/lib/time";
import { PAYMENT_METHODS, type Booking, type Payment } from "@/lib/types";
import { EmptyState, btnDark, btnLight, field } from "./Bits";

type Filter = "all" | PaymentStatus;
const FILTERS: { key: Filter; label: string }[] = [
  { key: "all", label: "All" },
  { key: "due", label: "Due" },
  { key: "part-paid", label: "Part-paid" },
  { key: "paid", label: "Paid" },
  { key: "unpriced", label: "Price not set" },
];
const STATUS_LABEL: Record<PaymentStatus, string> = {
  paid: "Paid",
  "part-paid": "Part-paid",
  due: "Due",
  unpriced: "Price not set",
};
const STATUS_CLS: Record<PaymentStatus, string> = {
  paid: "border-palm/30 bg-palm-soft text-palm",
  "part-paid": "border-brass/50 bg-amber-soft text-[#7a5a14]",
  due: "border-rust/30 bg-rust-soft text-rust",
  unpriced: "border-line bg-sand-2 text-slate",
};

export default function PaymentsManager({
  bookings,
  payments,
  roomNames,
  today,
}: {
  bookings: Booking[];
  payments: Payment[];
  roomNames: Record<string, string>;
  today: string;
}) {
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [month, setMonth] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [editing, setEditing] = useState<Payment | null>(null);
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(today);
  const [method, setMethod] = useState<string>("UPI");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  const rows = useMemo(() => {
    const term = q.trim().toLowerCase();
    return bookings
      .map((b) => ({ b, ...paymentSummary(b, payments), entries: payments.filter((p) => p.bookingId === b.id) }))
      .filter((r) => filter === "all" || r.status === filter)
      .filter((r) => !month || datePart(r.b.start).startsWith(month))
      .filter((r) => {
        if (!term) return true;
        const hay = `${r.b.name} ${r.b.phone} ${r.b.rooms.map((x) => roomNames[x.roomId]).join(" ")}`.toLowerCase();
        return hay.includes(term);
      })
      .sort((a, b) => {
        const rank = (s: PaymentStatus) => (s === "due" || s === "part-paid" ? 0 : s === "unpriced" ? 1 : 2);
        return rank(a.status) - rank(b.status) || a.b.start.localeCompare(b.b.start);
      });
  }, [bookings, payments, q, filter, month, roomNames]);

  const priced = rows.filter((r) => r.total != null);
  const billed = priced.reduce((s, r) => s + (r.total ?? 0), 0);
  const received = priced.reduce((s, r) => s + r.received, 0);
  const outstanding = priced.reduce((s, r) => s + (r.balance ?? 0), 0);
  const unpriced = rows.length - priced.length;

  function openRecord(row: (typeof rows)[number]) {
    setError("");
    setEditing(null);
    setOpenId(openId === row.b.id && !editing ? null : row.b.id);
    setAmount(row.balance ? String(row.balance) : "");
    setDate(today);
    setMethod("UPI");
    setNote("");
  }

  function openEdit(payment: Payment) {
    setError("");
    setEditing(payment);
    setOpenId(payment.bookingId);
    setAmount(String(payment.amount));
    setDate(payment.date);
    setMethod(payment.method);
    setNote(payment.note);
  }

  function submit(bookingId: string) {
    setError("");
    start(async () => {
      const r = await savePayment({
        id: editing?.id,
        bookingId,
        amount: Number(amount),
        date,
        method,
        note,
      });
      if (!r.ok) return setError(r.error);
      setEditing(null);
      setAmount("");
      setNote("");
    });
  }

  function remove(payment: Payment) {
    if (!confirm(`Delete this ${money(payment.amount)} payment entry? The balance will go up again.`)) return;
    setError("");
    start(async () => {
      const r = await deletePayment(payment.id);
      if (!r.ok) setError(r.error);
      if (editing?.id === payment.id) setEditing(null);
    });
  }

  return (
    <div>
      <section aria-label="Payment summary" className="navy-panel relative overflow-hidden rounded-[2rem] p-5 shadow-raised md:p-7">
        <div className="pointer-events-none absolute -right-16 -top-24 h-56 w-56 rounded-full bg-brass/25 blur-3xl" aria-hidden />
        <p className="relative text-[11px] font-semibold uppercase tracking-[0.18em] text-brass">
          {month ? "Bookings checking in that month" : filter === "all" ? "All confirmed bookings shown" : "Bookings in this view"}
        </p>
        <div className="relative mt-4 grid grid-cols-3 gap-4 max-sm:grid-cols-1">
          <div><p className="text-sm text-white/65">Room total given for</p><p className="mt-1 font-display text-4xl">{money(billed)}</p></div>
          <div><p className="text-sm text-white/65">Received</p><p className="mt-1 font-display text-4xl text-brass">{money(received)}</p></div>
          <div><p className="text-sm text-white/65">Balance to collect</p><p className="mt-1 font-display text-4xl">{money(outstanding)}</p></div>
        </div>
        {unpriced > 0 && <p className="relative mt-4 text-sm text-white/70">{unpriced} booking{unpriced === 1 ? "" : "s"} not included above because the room price is not set yet.</p>}
      </section>

      <div className="mt-5 grid gap-3 md:grid-cols-[1fr_12rem]">
        <div className="relative">
          <Search size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate" aria-hidden />
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search guest, phone or room" aria-label="Search payments" className="w-full rounded-full border border-line bg-white py-3 pl-11 pr-4 text-base shadow-card focus:border-brass focus:outline-none focus:ring-4 focus:ring-brass/25" />
        </div>
        <label className="flex items-center gap-2 rounded-full border border-line bg-white px-4 py-2 shadow-card">
          <span className="text-sm text-slate">Check-in month</span>
          <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} aria-label="Filter by check-in month" className="min-w-0 flex-1 bg-transparent text-base outline-none" />
        </label>
      </div>

      <div className="-mx-4 mb-5 mt-4 flex gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:px-0" role="tablist" aria-label="Filter payments">
        {FILTERS.map((f) => (
          <button key={f.key} role="tab" aria-selected={filter === f.key} onClick={() => setFilter(f.key)} className={`min-h-11 shrink-0 rounded-full px-4 text-sm font-medium transition active:scale-95 ${filter === f.key ? "bg-ink text-white shadow-card" : "border border-line bg-white shadow-card hover:bg-sand-2"}`}>
            {f.label}
          </button>
        ))}
        {month && <button onClick={() => setMonth("")} className="min-h-11 shrink-0 rounded-full border border-line bg-white px-4 text-sm font-medium shadow-card">All months</button>}
      </div>

      {error && <p role="alert" className="mb-4 rounded-2xl bg-rust-soft px-4 py-3 text-rust">{error}</p>}

      {rows.length === 0 ? (
        <EmptyState title="No bookings here" text="Confirmed bookings will appear here with their room total, money received and balance." />
      ) : (
        <ul className="space-y-3">
          {rows.map((row) => {
            const names = row.b.rooms.map((r) => roomNames[r.roomId] ?? r.roomId);
            const open = openId === row.b.id;
            return (
              <li key={row.b.id} className="overflow-hidden rounded-[1.75rem] border border-line/80 bg-gradient-to-b from-white to-[#fdfbf6] shadow-card">
                <div className="p-4 md:p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <Link href={`/admin/bookings/${row.b.id}`} className="text-lg font-semibold tracking-tight underline-offset-4 hover:underline">{row.b.name}</Link>
                      <p className="mt-1 flex items-center gap-1.5 text-sm text-slate"><BedDouble size={15} className="text-gold" aria-hidden />{names.join(", ") || "Room to be allotted"}</p>
                      <p className="mt-1 flex items-center gap-1.5 text-sm text-slate"><CalendarDays size={15} aria-hidden />{fmtDate(datePart(row.b.start), "day")} → {fmtDate(datePart(row.b.end), "day")}</p>
                    </div>
                    <span className={`rounded-full border px-3 py-1 text-xs font-semibold ${STATUS_CLS[row.status]}`}>{STATUS_LABEL[row.status]}</span>
                  </div>

                  <dl className="mt-4 grid grid-cols-3 gap-3 rounded-2xl bg-sand-2/60 p-3 text-center max-sm:grid-cols-3">
                    <div><dt className="text-[11px] font-semibold uppercase tracking-wide text-slate">Given for</dt><dd className="mt-1 font-display text-2xl">{row.total == null ? "Not set" : money(row.total)}</dd></div>
                    <div><dt className="text-[11px] font-semibold uppercase tracking-wide text-slate">Received</dt><dd className="mt-1 font-display text-2xl text-palm">{money(row.received)}</dd></div>
                    <div><dt className="text-[11px] font-semibold uppercase tracking-wide text-slate">Balance</dt><dd className={`mt-1 font-display text-2xl ${row.balance ? "text-rust" : ""}`}>{row.balance == null ? "—" : money(row.balance)}</dd></div>
                  </dl>

                  <div className="mt-4 flex flex-wrap gap-2">
                    {row.status === "unpriced" ? (
                      <Link href={`/admin/bookings/${row.b.id}`} className={btnDark}><Pencil size={16} aria-hidden /> Set room amount first</Link>
                    ) : row.balance && row.balance > 0 ? (
                      <button type="button" onClick={() => openRecord(row)} className={btnDark}><Plus size={17} aria-hidden /> Record payment</button>
                    ) : null}
                    <button type="button" onClick={() => { setEditing(null); setOpenId(open && !editing ? null : row.b.id); }} className={btnLight}>
                      <Wallet size={16} aria-hidden /> {open ? "Hide history" : `Payment history${row.entries.length ? ` (${row.entries.length})` : ""}`}
                    </button>
                  </div>
                </div>

                {open && (
                  <div className="border-t border-line/70 bg-white/70 p-4 md:p-5">
                    {(row.balance && row.balance > 0) || editing ? (
                      <form onSubmit={(e) => { e.preventDefault(); submit(row.b.id); }} className="grid gap-3 rounded-2xl border border-brass/40 bg-amber-soft/35 p-4 md:grid-cols-[1fr_1fr_1fr]">
                        <p className="font-display text-2xl md:col-span-3">{editing ? "Edit payment" : "Record payment"}</p>
                        <label className="block text-sm font-medium">Amount ₹<input required type="number" min={1} inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} className={`${field} mt-1.5`} /></label>
                        <label className="block text-sm font-medium">Date received<input required type="date" max={today} value={date} onChange={(e) => setDate(e.target.value)} className={`${field} mt-1.5`} /></label>
                        <label className="block text-sm font-medium">Received by<select value={method} onChange={(e) => setMethod(e.target.value)} className={`${field} mt-1.5`}>{PAYMENT_METHODS.map((m) => <option key={m}>{m}</option>)}</select></label>
                        <label className="block text-sm font-medium md:col-span-2">Note / reference <span className="font-normal text-slate">(optional)</span><input value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. UPI reference, part payment" className={`${field} mt-1.5`} /></label>
                        <div className="flex items-end gap-2">
                          <button disabled={pending} className={`${btnDark} flex-1`}>{pending ? "Saving…" : editing ? "Save payment" : "Save payment"}</button>
                          {editing && <button type="button" onClick={() => setEditing(null)} className={btnLight}>Cancel</button>}
                        </div>
                      </form>
                    ) : null}

                    <ul className="mt-4 divide-y divide-line/70">
                      {row.b.advance > 0 && (
                        <li className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                          <span><span className="font-semibold">{money(row.b.advance)}</span> <span className="text-slate">advance recorded on the booking</span></span>
                          <Link href={`/admin/bookings/${row.b.id}`} className="font-medium underline underline-offset-2">Edit in booking</Link>
                        </li>
                      )}
                      {row.entries.map((p) => (
                        <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                          <span><span className="font-semibold">{money(p.amount)}</span> <span className="text-slate">· {p.method} · {fmtDate(p.date, "day")}{p.note ? ` · ${p.note}` : ""}</span></span>
                          <span className="flex gap-2">
                            <button type="button" onClick={() => openEdit(p)} className="inline-flex min-h-10 items-center gap-1 rounded-full border border-line bg-white px-3 font-medium"><Pencil size={14} aria-hidden /> Edit</button>
                            <button type="button" disabled={pending} onClick={() => remove(p)} className="inline-flex min-h-10 items-center gap-1 rounded-full border border-line bg-white px-3 font-medium text-rust"><Trash2 size={14} aria-hidden /> Delete</button>
                          </span>
                        </li>
                      ))}
                      {row.entries.length === 0 && row.b.advance === 0 && <li className="py-3 text-sm text-slate">No payment recorded yet.</li>}
                    </ul>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
