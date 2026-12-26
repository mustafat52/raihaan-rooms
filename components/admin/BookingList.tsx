"use client";

import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { BedDouble, CalendarDays, Check, MessageCircle, Pencil, Search, X } from "lucide-react";
import type { Booking, Payment } from "@/lib/types";
import { setBookingStatus } from "@/app/admin/actions";
import { datePart, diffDays, fmtDate, fmtTime, money, timePart } from "@/lib/time";
import { fatemiLabel } from "@/lib/fatemi";
import { replyText, waLink } from "@/lib/admin-utils";
import { paymentSummary } from "@/lib/payments";
import { EmptyState, StatusBadge, btnLight } from "./Bits";

export type FilterKey = "requests" | "upcoming" | "inhouse" | "past" | "cancelled" | "all";

const FILTERS: { key: FilterKey; label: string }[] = [
  { key: "requests", label: "Requests" },
  { key: "upcoming", label: "Upcoming" },
  { key: "inhouse", label: "Staying now" },
  { key: "past", label: "Past" },
  { key: "cancelled", label: "Cancelled" },
  { key: "all", label: "All" },
];

function match(b: Booking, f: FilterKey, today: string): boolean {
  const s = datePart(b.start);
  const e = datePart(b.end);
  switch (f) {
    case "requests":
      return b.status === "pending";
    case "upcoming":
      return b.status === "confirmed" && s >= today;
    case "inhouse":
      return b.status === "confirmed" && s <= today && e >= today && !(s > today);
    case "past":
      return b.status === "confirmed" && e < today;
    case "cancelled":
      return b.status === "cancelled";
    default:
      return true;
  }
}

export default function BookingList({
  bookings,
  payments,
  roomNames,
  today,
  initial,
}: {
  bookings: Booking[];
  payments: Payment[];
  roomNames: Record<string, string>;
  today: string;
  initial: FilterKey;
}) {
  const [filter, setFilter] = useState<FilterKey>(initial);
  const [q, setQ] = useState("");
  const [error, setError] = useState<{ id: string; text: string } | null>(null);
  const [pending, start] = useTransition();

  const counts = useMemo(
    () => Object.fromEntries(FILTERS.map((f) => [f.key, bookings.filter((b) => match(b, f.key, today)).length])),
    [bookings, today],
  );

  const list = useMemo(() => {
    const term = q.trim().toLowerCase();
    const rows = bookings.filter((b) => match(b, filter, today)).filter((b) => {
      if (!term) return true;
      const hay = `${b.name} ${b.phone} ${b.its} ${b.city} ${b.rooms.map((r) => roomNames[r.roomId]).join(" ")}`.toLowerCase();
      return hay.includes(term);
    });
    const desc = filter === "past" || filter === "all" || filter === "cancelled";
    return rows.sort((a, b) => (desc ? b.start.localeCompare(a.start) : a.start.localeCompare(b.start)));
  }, [bookings, filter, q, today, roomNames]);

  function act(id: string, status: "confirmed" | "cancelled") {
    setError(null);
    start(async () => {
      const r = await setBookingStatus(id, status);
      if (!r.ok) setError({ id, text: r.error });
    });
  }

  return (
    <div>
      <div className="relative mb-4">
        <Search size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate" aria-hidden />
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search name, phone, room"
          aria-label="Search bookings"
          className="w-full rounded-full border border-line bg-white py-3 pl-11 pr-4 text-base shadow-card transition placeholder:text-slate focus:border-brass focus:outline-none focus:ring-4 focus:ring-brass/25"
        />
      </div>

      <div className="-mx-4 mb-5 flex gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:px-0" role="tablist" aria-label="Filter bookings">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            role="tab"
            aria-selected={filter === f.key}
            onClick={() => setFilter(f.key)}
            className={`inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full px-4 text-sm font-medium transition active:scale-95 ${
              filter === f.key
                ? "border border-ink bg-gradient-to-b from-navy-2 to-ink text-white shadow-card"
                : "border border-line bg-white shadow-card hover:-translate-y-px hover:bg-sand-2 active:translate-y-0"
            }`}
          >
            {f.label}
            <span
              className={`rounded-full px-1.5 py-0.5 text-[11px] font-semibold leading-none ${
                filter === f.key ? "bg-brass text-ink" : "bg-sand-2 text-slate"
              }`}
            >
              {counts[f.key]}
            </span>
          </button>
        ))}
      </div>

      {list.length === 0 ? (
        <EmptyState
          title={q ? "No matches" : filter === "requests" ? "No new requests" : "Nothing here yet"}
          text={
            q
              ? `No bookings match "${q}".`
              : filter === "requests"
                ? "Website requests will appear here."
                : "Bookings in this view will appear here."
          }
        >
          {q && (
            <button
              type="button"
              onClick={() => setQ("")}
              className="inline-flex min-h-11 items-center rounded-full border border-line bg-white px-5 text-sm font-medium shadow-card transition hover:-translate-y-px hover:bg-sand-2 active:translate-y-0 active:scale-[0.97]"
            >
              Clear search
            </button>
          )}
        </EmptyState>
      ) : (
        <ul className="space-y-3">
          {list.map((b) => {
            const names = b.rooms.map((r) => roomNames[r.roomId] ?? r.roomId);
            const nights = Math.max(1, diffDays(datePart(b.start), datePart(b.end)));
            const { total, received, balance } = paymentSummary(b, payments);
            return (
              <li
                key={b.id}
                className="relative overflow-hidden rounded-3xl border border-line bg-gradient-to-b from-white to-[#fdfbf7] p-4 pl-5 shadow-card transition hover:-translate-y-0.5 hover:shadow-raised"
              >
                <span
                  className={`absolute inset-y-0 left-0 w-1.5 ${
                    b.status === "pending" ? "bg-brass" : b.status === "confirmed" ? "bg-palm" : "bg-line"
                  }`}
                  aria-hidden
                />
                <Link href={`/admin/bookings/${b.id}`} className="block">
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-lg font-semibold tracking-tight">{b.name}</p>
                    <StatusBadge status={b.status} />
                  </div>
                  <p className="mt-0.5 flex items-center gap-1.5 text-sm text-slate">
                    <BedDouble size={15} className="shrink-0 text-gold" aria-hidden />
                    <span className="truncate">{names.length ? names.join(", ") : "Room to be allotted"}</span>
                  </p>
                  <p className="mt-2.5 flex items-center gap-1.5 text-sm">
                    <CalendarDays size={15} className="shrink-0 text-slate" aria-hidden />
                    <span>
                      {fmtDate(datePart(b.start), "day")}, {fmtTime(timePart(b.start))} → {fmtDate(datePart(b.end), "day")},{" "}
                      {fmtTime(timePart(b.end))}
                      <span className="text-slate"> · {nights} night{nights === 1 ? "" : "s"}</span>
                    </span>
                  </p>
                  <p className="pl-[1.375rem] text-xs text-gold">
                    {fatemiLabel(datePart(b.start))} → {fatemiLabel(datePart(b.end))}
                  </p>
                  {total != null && total > 0 ? (
                    <p className="mt-1 text-sm text-slate">
                      {money(total)}
                      {received > 0 && ` · received ${money(received)}`}
                      {b.status === "confirmed" && (balance ?? 0) > 0 && (
                        <span className="ml-2 inline-flex items-center gap-1.5 rounded-full border border-brass/50 bg-amber-soft px-2 py-0.5 text-xs font-semibold text-[#7a5a14]">
                          <span className="h-1.5 w-1.5 rounded-full bg-brass" aria-hidden />
                          {money(balance)} due
                        </span>
                      )}
                      {b.status === "confirmed" && balance === 0 && (
                        <span className="ml-2 inline-flex items-center gap-1.5 rounded-full border border-palm/30 bg-palm-soft px-2 py-0.5 text-xs font-semibold text-palm">
                          <span className="h-1.5 w-1.5 rounded-full bg-palm" aria-hidden />
                          Paid
                        </span>
                      )}
                    </p>
                  ) : (
                    b.status !== "cancelled" && <p className="mt-1 text-sm text-rust">No price set yet</p>
                  )}
                </Link>
                <div className="mt-3 flex gap-2 [&>*]:flex-1 [&>*]:!px-2 sm:[&>*]:flex-none sm:[&>*]:!px-5">
                  {b.phone && (
                    <a
                      href={waLink(b.phone, replyText(b, names, received))}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`${btnLight} text-palm shadow-card transition hover:-translate-y-px hover:shadow-raised active:translate-y-0 active:scale-[0.97]`}
                    >
                      <MessageCircle size={16} aria-hidden /> WhatsApp
                    </a>
                  )}
                  {b.status === "pending" &&
                    (b.rooms.length === 0 ? (
                      <Link href={`/admin/bookings/${b.id}`} className={`${btnLight} !border-brass !bg-amber-soft !text-ink shadow-card transition hover:-translate-y-px hover:shadow-raised active:translate-y-0 active:scale-[0.97]`}>
                        Allot a room
                      </Link>
                    ) : (
                      <button disabled={pending} onClick={() => act(b.id, "confirmed")} className={`${btnLight} !border-palm bg-gradient-to-b from-[#4a6f50] to-palm !text-white shadow-card transition hover:-translate-y-px hover:shadow-raised active:translate-y-0 active:scale-[0.97]`}>
                        <Check size={16} aria-hidden /> Confirm
                      </button>
                    ))}
                  {b.status !== "cancelled" && (
                    <button
                      disabled={pending}
                      onClick={() => {
                        if (confirm(`Cancel ${b.name}'s booking?`)) act(b.id, "cancelled");
                      }}
                      className={`${btnLight} shadow-card transition hover:-translate-y-px hover:shadow-raised active:translate-y-0 active:scale-[0.97]`}
                    >
                      <X size={16} aria-hidden /> Cancel
                    </button>
                  )}
                  <Link href={`/admin/bookings/${b.id}`} className={`${btnLight} shadow-card transition hover:-translate-y-px hover:shadow-raised active:translate-y-0 active:scale-[0.97]`}>
                    <Pencil size={16} aria-hidden /> Edit
                  </Link>
                </div>
                {error?.id === b.id && (
                  <p role="alert" className="mt-3 rounded-xl bg-rust-soft px-3 py-2 text-sm text-rust">
                    {error.text}
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
