"use client";

import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { Check, MessageCircle, Pencil, Search, X } from "lucide-react";
import type { Booking } from "@/lib/types";
import { setBookingStatus } from "@/app/admin/actions";
import { datePart, diffDays, fmtDate, fmtTime, money, timePart } from "@/lib/time";
import { fatemiLabel } from "@/lib/fatemi";
import { bookingTotal, replyText, waLink } from "@/lib/admin-utils";
import { StatusBadge, btnLight } from "./Bits";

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
  roomNames,
  today,
  initial,
}: {
  bookings: Booking[];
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
          className="w-full rounded-full border border-line bg-white py-3 pl-11 pr-4 text-base"
        />
      </div>

      <div className="-mx-4 mb-5 flex gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:px-0" role="tablist" aria-label="Filter bookings">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            role="tab"
            aria-selected={filter === f.key}
            onClick={() => setFilter(f.key)}
            className={`min-h-11 shrink-0 rounded-full px-4 text-sm font-medium ${
              filter === f.key ? "bg-ink text-white" : "border border-line bg-white hover:bg-sand-2"
            }`}
          >
            {f.label} <span className={filter === f.key ? "text-white/70" : "text-slate"}>{counts[f.key]}</span>
          </button>
        ))}
      </div>

      {list.length === 0 ? (
        <p className="rounded-3xl border border-dashed border-line p-8 text-center text-slate">Nothing here.</p>
      ) : (
        <ul className="space-y-3">
          {list.map((b) => {
            const names = b.rooms.map((r) => roomNames[r.roomId] ?? r.roomId);
            const nights = Math.max(1, diffDays(datePart(b.start), datePart(b.end)));
            const total = bookingTotal(b);
            return (
              <li key={b.id} className="rounded-3xl border border-line bg-white p-4">
                <Link href={`/admin/bookings/${b.id}`} className="block">
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-lg font-medium">{b.name}</p>
                    <StatusBadge status={b.status} />
                  </div>
                  <p className="text-sm text-slate">{names.length ? names.join(", ") : "Room to be allotted"}</p>
                  <p className="mt-2 text-sm">
                    {fmtDate(datePart(b.start), "day")}, {fmtTime(timePart(b.start))} → {fmtDate(datePart(b.end), "day")},{" "}
                    {fmtTime(timePart(b.end))}
                    <span className="text-slate"> · {nights} night{nights === 1 ? "" : "s"}</span>
                  </p>
                  <p className="text-xs text-gold">
                    {fatemiLabel(datePart(b.start))} → {fatemiLabel(datePart(b.end))}
                  </p>
                  {total > 0 && (
                    <p className="mt-1 text-sm text-slate">
                      {money(total)}
                      {b.advance > 0 && ` · advance ${money(b.advance)} · balance ${money(Math.max(0, total - b.advance))}`}
                    </p>
                  )}
                </Link>
                <div className="mt-3 flex gap-2 [&>*]:flex-1 [&>*]:!px-2 sm:[&>*]:flex-none sm:[&>*]:!px-5">
                  {b.phone && (
                    <a
                      href={waLink(b.phone, replyText(b, names))}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`${btnLight} text-palm`}
                    >
                      <MessageCircle size={16} aria-hidden /> WhatsApp
                    </a>
                  )}
                  {b.status === "pending" && (
                    <button disabled={pending} onClick={() => act(b.id, "confirmed")} className={`${btnLight} !border-palm !bg-palm !text-white`}>
                      <Check size={16} aria-hidden /> Confirm
                    </button>
                  )}
                  {b.status !== "cancelled" && (
                    <button
                      disabled={pending}
                      onClick={() => {
                        if (confirm(`Cancel ${b.name}'s booking?`)) act(b.id, "cancelled");
                      }}
                      className={btnLight}
                    >
                      <X size={16} aria-hidden /> Cancel
                    </button>
                  )}
                  <Link href={`/admin/bookings/${b.id}`} className={btnLight}>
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
