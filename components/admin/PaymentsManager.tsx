"use client";

import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { Pencil, Plus, Search, Trash2 } from "lucide-react";
import { deletePayment, savePayment } from "@/app/admin/actions";
import { paymentSummary, type PaymentStatus } from "@/lib/payments";
import { datePart, fmtDate, money } from "@/lib/time";
import { PAYMENT_METHODS, type Booking, type ConfirmationMessageSettings, type Payment } from "@/lib/types";
import { refundLabel } from "@/lib/cancellation";
import CancellationSummary from "./CancellationSummary";
import { EmptyState, btnDark, btnLight, field } from "./Bits";

type Filter = "all" | PaymentStatus | "cancelled";
const FILTERS: { key: Filter; label: string }[] = [
  { key: "all", label: "All" },
  { key: "due", label: "Due" },
  { key: "part-paid", label: "Part-paid" },
  { key: "paid", label: "Paid" },
  { key: "unpriced", label: "Price not set" },
  { key: "cancelled", label: "Cancelled / refunds" },
];
const STATUS_LABEL: Record<PaymentStatus, string> = {
  paid: "Paid",
  "part-paid": "Part-paid",
  due: "Due",
  unpriced: "Price not set",
};
const STATUS_CLS: Record<PaymentStatus, string> = {
  paid: "text-[#3d5c40]",
  "part-paid": "text-[#7c5a12]",
  due: "text-[#8f3d31]",
  unpriced: "text-[#5f6459]",
};

export default function PaymentsManager({
  bookings,
  payments,
  roomNames,
  today,
  messageSettings,
}: {
  bookings: Booking[];
  payments: Payment[];
  roomNames: Record<string, string>;
  today: string;
  messageSettings: ConfirmationMessageSettings;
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
      .filter((b) => b.status === "confirmed")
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

  const cancelledRows = useMemo(() => {
    const term = q.trim().toLowerCase();
    return bookings
      .map((b) => {
        const active = b.status === "cancelled" ? b.cancellation ?? null : null;
        const pendingHistory = [...(b.cancellationHistory ?? [])].filter((c) => c.refundStatus === "pending").pop() ?? null;
        const cancellation = active ?? pendingHistory;
        return cancellation ? { b, cancellation, archived: !active } : null;
      })
      .filter((r): r is NonNullable<typeof r> => Boolean(r))
      .filter((r) => !month || r.cancellation.cancelledAt.startsWith(month))
      .filter((r) => {
        if (!term) return true;
        const hay = `${r.b.name} ${r.b.phone} ${r.b.rooms.map((x) => roomNames[x.roomId]).join(" ")} ${r.cancellation.reason}`.toLowerCase();
        return hay.includes(term);
      })
      .sort((a, b2) =>
        (a.cancellation.refundStatus === "pending" ? 0 : 1) - (b2.cancellation.refundStatus === "pending" ? 0 : 1) ||
        b2.cancellation.cancelledAt.localeCompare(a.cancellation.cancelledAt),
      );
  }, [bookings, q, month, roomNames]);

  const pendingRefunds = cancelledRows.filter((r) => r.cancellation.refundStatus === "pending");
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
      {filter === "cancelled" ? (
        <section aria-label="Cancellation money summary" className="overflow-hidden rounded-lg border border-[#d9d1bf] bg-[#fffdf7]">
          <p className="border-b border-[#e3dbc8] px-4 py-2.5 text-xs font-bold uppercase tracking-[0.09em] text-[#5f6459]">
            {month ? "Cancellations in that month" : "All cancellations shown"}
          </p>
          <dl className="grid grid-cols-3 divide-x divide-[#e3dbc8] max-sm:grid-cols-1 max-sm:divide-x-0 max-sm:[&>*+*]:border-t max-sm:[&>*+*]:border-[#e3dbc8]">
            <div className="px-4 py-3.5"><dt className="text-xs font-semibold text-[#5f6459]">Cancellation charges kept</dt><dd className="mt-1 text-2xl font-semibold tabular-nums">{money(cancelledRows.reduce((s, r) => s + Math.min(r.cancellation.charge, r.cancellation.receivedSnapshot), 0))}</dd></div>
            <div className="px-4 py-3.5"><dt className="text-xs font-semibold text-[#5f6459]">Refunds pending</dt><dd className="mt-1 text-2xl font-semibold tabular-nums text-[#8f3d31]">{money(pendingRefunds.reduce((s, r) => s + r.cancellation.refundAmount, 0))}</dd></div>
            <div className="px-4 py-3.5"><dt className="text-xs font-semibold text-[#5f6459]">Refunds paid</dt><dd className="mt-1 text-2xl font-semibold tabular-nums text-[#3d5c40]">{money(cancelledRows.filter((r) => r.cancellation.refundStatus === "refunded").reduce((s, r) => s + r.cancellation.refundAmount, 0))}</dd></div>
          </dl>
        </section>
      ) : (
      <section aria-label="Payment summary" className="overflow-hidden rounded-lg border border-[#d9d1bf] bg-[#fffdf7]">
        <p className="border-b border-[#e3dbc8] px-4 py-2.5 text-xs font-bold uppercase tracking-[0.09em] text-[#5f6459]">
          {month ? "Bookings checking in that month" : filter === "all" ? "All confirmed bookings shown" : "Bookings in this view"}
        </p>
        <dl className="grid grid-cols-3 divide-x divide-[#e3dbc8] max-sm:grid-cols-1 max-sm:divide-x-0 max-sm:[&>*+*]:border-t max-sm:[&>*+*]:border-[#e3dbc8]">
          <div className="px-4 py-3.5"><dt className="text-xs font-semibold text-[#5f6459]">Room total given for</dt><dd className="mt-1 text-2xl font-semibold tabular-nums">{money(billed)}</dd></div>
          <div className="px-4 py-3.5"><dt className="text-xs font-semibold text-[#5f6459]">Received</dt><dd className="mt-1 text-2xl font-semibold tabular-nums text-[#3d5c40]">{money(received)}</dd></div>
          <div className="px-4 py-3.5"><dt className="text-xs font-semibold text-[#5f6459]">Balance to collect</dt><dd className="mt-1 text-2xl font-semibold tabular-nums text-[#8f3d31]">{money(outstanding)}</dd></div>
        </dl>
        {unpriced > 0 && <p className="border-t border-[#e3dbc8] px-4 py-2.5 text-sm text-[#5f6459]">{unpriced} booking{unpriced === 1 ? "" : "s"} not included above because the room price is not set yet.</p>}
      </section>
      )}

      <div className="ops-toolbar mt-4 md:grid md:grid-cols-[1fr_15rem]">
        <div className="relative">
          <Search size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#7a7e72]" aria-hidden />
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search guest, phone or room" aria-label="Search payments" className="min-h-11 w-full rounded-lg border border-[#c9bfa6] bg-white py-2.5 pl-10 pr-3 text-base focus:border-[#3d5c40] focus:outline-none focus:ring-2 focus:ring-[#3d5c40]/25" />
        </div>
        <label className="flex min-h-11 items-center gap-2 rounded-lg border border-[#c9bfa6] bg-white px-3 py-1.5">
          <span className="whitespace-nowrap text-sm font-medium text-[#5f6459]">{filter === "cancelled" ? "Cancelled month" : "Check-in month"}</span>
          <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} aria-label="Filter by month" className="min-w-0 flex-1 bg-transparent text-base outline-none" />
        </label>
      </div>

      <div className="mb-4 mt-3 flex flex-wrap gap-2" role="tablist" aria-label="Filter payments">
        {FILTERS.map((f) => (
          <button key={f.key} role="tab" aria-selected={filter === f.key} onClick={() => setFilter(f.key)} className="ops-filter">
            {f.label}
            {f.key === "cancelled" && pendingRefunds.length > 0 && (
              <span className="text-xs font-semibold tabular-nums text-[#8f3d31]">{pendingRefunds.length} pending</span>
            )}
          </button>
        ))}
        {month && <button onClick={() => setMonth("")} className="ops-filter">All months</button>}
      </div>

      {error && <p role="alert" className="mb-4 rounded-lg border border-[#d8a99d] bg-[#f7e9e4] px-4 py-3 text-[#8f3d31]">{error}</p>}

      {filter === "cancelled" ? (
        cancelledRows.length === 0 ? (
          <EmptyState title="No cancellations here" text="Cancelled bookings will appear here with the charge kept and any refund still pending." />
        ) : (
          <ul className="space-y-3">
            {cancelledRows.map(({ b, cancellation, archived }) => (
              <li key={`${b.id}-${cancellation.cancelledAt}`}>
                <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-2 px-1">
                  <Link href={`/admin/bookings/${b.id}`} className="text-base font-semibold underline-offset-4 hover:underline">{b.name}</Link>
                  <span className="text-sm text-[#5f6459]">
                    {b.rooms.map((r) => roomNames[r.roomId] ?? r.roomId).join(", ") || "Room to be allotted"} · {fmtDate(datePart(b.start), "day")} → {fmtDate(datePart(b.end), "day")} · {refundLabel(cancellation)}
                  </span>
                </div>
                <CancellationSummary
                  booking={b}
                  cancellation={cancellation}
                  roomNames={b.rooms.map((r) => roomNames[r.roomId] ?? r.roomId)}
                  received={cancellation.receivedSnapshot}
                  settings={messageSettings}
                  today={today}
                  archived={archived}
                />
              </li>
            ))}
          </ul>
        )
      ) : rows.length === 0 ? (
        <EmptyState title="No bookings here" text="Confirmed bookings will appear here with their room total, money received and balance." />
      ) : (
        <ul className="ops-register">
          {rows.map((row) => {
            const names = row.b.rooms.map((r) => roomNames[r.roomId] ?? r.roomId);
            const open = openId === row.b.id;
            return (
              <li key={row.b.id} className="bg-[#fffdf7]">
                <div className="px-4 py-3.5 lg:grid lg:grid-cols-[minmax(15rem,1fr)_minmax(21rem,1.15fr)_auto] lg:items-center lg:gap-x-6">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <Link href={`/admin/bookings/${row.b.id}`} className="text-base font-semibold underline-offset-4 hover:underline">{row.b.name}</Link>
                      <p className="mt-0.5 truncate text-sm font-medium text-[#34382f]">{names.join(", ") || "Room to be allotted"}</p>
                      <p className="mt-0.5 text-sm text-[#5f6459]">{fmtDate(datePart(row.b.start), "day")} → {fmtDate(datePart(row.b.end), "day")}</p>
                    </div>
                    <span className={`ops-status ${STATUS_CLS[row.status]}`}>{STATUS_LABEL[row.status]}</span>
                  </div>

                  <dl className="mt-3 grid grid-cols-3 divide-x divide-[#e3dbc8] border-y border-[#e3dbc8] py-2.5 lg:mt-0 lg:border-y-0 lg:py-0">
                    <div className="pr-3"><dt className="text-[11px] font-bold uppercase tracking-wide text-[#5f6459]">Given for</dt><dd className="mt-0.5 text-lg font-semibold tabular-nums">{row.total == null ? "Not set" : money(row.total)}</dd></div>
                    <div className="px-3"><dt className="text-[11px] font-bold uppercase tracking-wide text-[#5f6459]">Received</dt><dd className="mt-0.5 text-lg font-semibold tabular-nums text-[#3d5c40]">{money(row.received)}</dd></div>
                    <div className="pl-3 text-right"><dt className="text-[11px] font-bold uppercase tracking-wide text-[#5f6459]">Balance</dt><dd className={`mt-0.5 text-lg font-semibold tabular-nums ${row.balance ? "text-[#8f3d31]" : ""}`}>{row.balance == null ? "—" : money(row.balance)}</dd></div>
                  </dl>

                  <div className="mt-3 flex flex-wrap gap-2 lg:mt-0 lg:justify-end">
                    {row.status === "unpriced" ? (
                      <Link href={`/admin/bookings/${row.b.id}`} className={btnDark}><Pencil size={16} aria-hidden /> Set room amount first</Link>
                    ) : row.balance && row.balance > 0 ? (
                      <button type="button" onClick={() => openRecord(row)} className={btnDark}><Plus size={17} aria-hidden /> Record payment</button>
                    ) : null}
                    <button type="button" onClick={() => { setEditing(null); setOpenId(open && !editing ? null : row.b.id); }} className={btnLight}>
                      {open ? "Hide history" : `Payment history${row.entries.length ? ` (${row.entries.length})` : ""}`}
                    </button>
                  </div>
                </div>

                {open && (
                  <div className="border-t border-[#e3dbc8] bg-[#faf6ea] px-4 py-4">
                    {(row.balance && row.balance > 0) || editing ? (
                      <form onSubmit={(e) => { e.preventDefault(); submit(row.b.id); }} className="grid gap-3 rounded-lg border border-[#d9d1bf] bg-[#fffdf7] p-4 md:grid-cols-[1fr_1fr_1fr]">
                        <p className="text-base font-semibold md:col-span-3">{editing ? "Edit payment" : "Record payment"}</p>
                        <label className="block text-sm font-medium">Amount ₹<input required type="number" min={1} inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} className={`${field} mt-1.5`} /></label>
                        <label className="block text-sm font-medium">Date received<input required type="date" max={today} value={date} onChange={(e) => setDate(e.target.value)} className={`${field} mt-1.5`} /></label>
                        <label className="block text-sm font-medium">Received by<select value={method} onChange={(e) => setMethod(e.target.value)} className={`${field} mt-1.5`}>{PAYMENT_METHODS.map((m) => <option key={m}>{m}</option>)}</select></label>
                        <label className="block text-sm font-medium md:col-span-2">Note / reference <span className="font-normal text-[#5f6459]">(optional)</span><input value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. UPI reference, part payment" className={`${field} mt-1.5`} /></label>
                        <div className="flex items-end gap-2">
                          <button disabled={pending} className={`${btnDark} flex-1`}>{pending ? "Saving…" : editing ? "Save payment" : "Save payment"}</button>
                          {editing && <button type="button" onClick={() => setEditing(null)} className={btnLight}>Cancel</button>}
                        </div>
                      </form>
                    ) : null}

                    <ul className="mt-4 divide-y divide-[#e3dbc8]">
                      {row.b.advance > 0 && (
                        <li className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                          <span><span className="font-semibold">{money(row.b.advance)}</span> <span className="text-[#5f6459]">advance recorded on the booking</span></span>
                          <Link href={`/admin/bookings/${row.b.id}`} className="font-medium underline underline-offset-2">Edit in booking</Link>
                        </li>
                      )}
                      {row.entries.map((p) => (
                        <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                          <span><span className="font-semibold">{money(p.amount)}</span> <span className="text-[#5f6459]">· {p.method} · {fmtDate(p.date, "day")}{p.note ? ` · ${p.note}` : ""}</span></span>
                          <span className="flex gap-2">
                            <button type="button" onClick={() => openEdit(p)} className="inline-flex min-h-11 items-center gap-1 rounded-lg border border-[#c9bfa6] bg-white px-3 font-medium hover:bg-[#faf6ea]"><Pencil size={14} aria-hidden /> Edit</button>
                            <button type="button" disabled={pending} onClick={() => remove(p)} className="inline-flex min-h-11 items-center gap-1 rounded-lg border border-[#c9bfa6] bg-white px-3 font-medium text-[#8f3d31] hover:bg-[#f7e9e4]"><Trash2 size={14} aria-hidden /> Delete</button>
                          </span>
                        </li>
                      ))}
                      {row.entries.length === 0 && row.b.advance === 0 && <li className="py-3 text-sm text-[#5f6459]">No payment recorded yet.</li>}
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
