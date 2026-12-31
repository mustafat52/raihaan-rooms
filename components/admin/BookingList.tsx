"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, useTransition } from "react";
import { Check, Pencil, Search, X } from "lucide-react";
import { useRouter } from "next/navigation";
import type { Block, Booking, ConfirmationMessageSettings, Payment } from "@/lib/types";
import type { AdminRoom } from "@/lib/data";
import { isTransitRequest, needsRoomSuggestions, prefersGroundFloor, recommendRoomsForRequest } from "@/lib/availability";
import { cancelBooking, setBookingStatus } from "@/app/admin/actions";
import CancelBookingDialog, { type ArrivedState } from "./CancelBookingDialog";
import { refundLabel } from "@/lib/cancellation";
import { datePart, diffDays, fmtDate, fmtTime, money, timePart } from "@/lib/time";
import { fatemiLabel } from "@/lib/fatemi";
import WhatsAppBookingButton from "./WhatsAppBookingButton";
import { paymentSummary } from "@/lib/payments";
import { EmptyState, SimpleFormBadge, StatusBadge, btnLight } from "./Bits";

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
  rooms = [],
  blocks = [],
  roomStatuses = {},
  messageSettings,
  justConfirmedId,
  justCancelledId,
  stayStates = {},
}: {
  bookings: Booking[];
  payments: Payment[];
  roomNames: Record<string, string>;
  today: string;
  initial: FilterKey;
  rooms?: AdminRoom[];
  blocks?: Block[];
  roomStatuses?: Record<string, "ready" | "needs-cleaning">;
  messageSettings: ConfirmationMessageSettings;
  justConfirmedId?: string;
  justCancelledId?: string;
  stayStates?: Record<string, { arrivedAt: string | null; departedAt: string | null }>;
}) {
  const router = useRouter();
  const [filter, setFilter] = useState<FilterKey>(initial);
  const [q, setQ] = useState("");
  const [error, setError] = useState<{ id: string; text: string } | null>(null);
  const [pending, start] = useTransition();
  const [cancelTarget, setCancelTarget] = useState<Booking | null>(null);

  // Follow the URL filter when navigation lands here (e.g. just-cancelled
  // banner -> Done), instead of keeping the previous tab's state.
  useEffect(() => setFilter(initial), [initial]);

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

  function act(id: string) {
    setError(null);
    start(async () => {
      const r = await setBookingStatus(id, "confirmed");
      if (!r.ok) {
        setError({ id, text: r.error });
        return;
      }
      // Land on the next step instead of silently moving the row away.
      router.push(`/admin/bookings?f=upcoming&confirmed=${encodeURIComponent(id)}`);
      router.refresh();
    });
  }

  const arrivedStateOf = (b: Booking): ArrivedState => {
    const stay = stayStates[b.id];
    if (stay?.departedAt) return "departed";
    if (stay?.arrivedAt) return "arrived";
    return "none";
  };

  const justConfirmed = justConfirmedId
    ? bookings.find((b) => b.id === justConfirmedId && b.status === "confirmed")
    : undefined;
  const justCancelled = justCancelledId
    ? bookings.find((b) => b.id === justCancelledId && b.status === "cancelled")
    : undefined;

  return (
    <div>
      <div className="ops-toolbar mb-3"><div className="relative min-w-0 flex-1">
        <Search size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#7a7e72]" aria-hidden />
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search name, phone, room"
          aria-label="Search bookings"
          className="min-h-11 w-full rounded-lg border border-[#c9bfa6] bg-white py-2.5 pl-10 pr-3 text-base placeholder:text-[#7a7e72] focus:border-[#3d5c40] focus:outline-none focus:ring-2 focus:ring-[#3d5c40]/25"
        />
      </div></div>

      {justConfirmed && (
        <section
          aria-label="Booking confirmed"
          className="mb-4 rounded-lg border border-[#3d5c40] bg-[#eef0e6] px-4 py-4"
        >
          <p className="font-semibold text-[#22251f]">
            {justConfirmed.rooms.length === 1 ? "Room locked" : "Rooms locked"} — send the confirmation
          </p>
          <p className="mt-1 text-sm leading-relaxed text-[#454a40]">
            {justConfirmed.name} · {justConfirmed.rooms.map((r) => roomNames[r.roomId] ?? r.roomId).join(", ")} ·{" "}
            {fmtDate(datePart(justConfirmed.start), "day")}, {fmtTime(timePart(justConfirmed.start))} to{" "}
            {fmtDate(datePart(justConfirmed.end), "day")}, {fmtTime(timePart(justConfirmed.end))}
          </p>
          {!justConfirmed.phone && (
            <p className="mt-2 text-sm font-medium text-[#7c5a12]">
              No WhatsApp number on this booking, so the confirmation cannot be sent. Add the number in Edit.
            </p>
          )}
          {paymentSummary(justConfirmed, payments).total == null && (
            <p className="mt-2 text-sm font-medium text-[#7c5a12]">
              Price is not set yet. The message will say “Total: To be confirmed” and will not show a balance.
            </p>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            <WhatsAppBookingButton
              booking={justConfirmed}
              roomNames={justConfirmed.rooms.map((r) => roomNames[r.roomId] ?? r.roomId)}
              received={paymentSummary(justConfirmed, payments).received}
              settings={messageSettings}
            />
            <Link href="/admin/bookings?f=upcoming" className={btnLight}>
              Done
            </Link>
          </div>
        </section>
      )}

      {justCancelled && (
        <section
          aria-label="Booking cancelled"
          className="mb-4 rounded-lg border border-[#b9ae94] bg-[#faf6ea] px-4 py-4"
        >
          <p className="font-semibold text-[#22251f]">Booking cancelled — room freed</p>
          <p className="mt-1 text-sm leading-relaxed text-[#454a40]">
            {justCancelled.name} · {justCancelled.rooms.map((r) => roomNames[r.roomId] ?? r.roomId).join(", ") || "Room to be allotted"} ·{" "}
            {fmtDate(datePart(justCancelled.start), "day")}, {fmtTime(timePart(justCancelled.start))} to{" "}
            {fmtDate(datePart(justCancelled.end), "day")}, {fmtTime(timePart(justCancelled.end))}
          </p>
          {justCancelled.cancellation && (
            <p className="mt-1 text-sm text-[#454a40]">
              {justCancelled.cancellation.reason} · Charge {money(justCancelled.cancellation.charge)} ·{" "}
              {refundLabel(justCancelled.cancellation)}
            </p>
          )}
          {!justCancelled.phone && (
            <p className="mt-2 text-sm font-medium text-[#7c5a12]">
              No WhatsApp number on this booking, so the cancellation message cannot be sent.
            </p>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            <WhatsAppBookingButton
              booking={justCancelled}
              roomNames={justCancelled.rooms.map((r) => roomNames[r.roomId] ?? r.roomId)}
              received={paymentSummary(justCancelled, payments).received}
              settings={messageSettings}
            />
            <Link href="/admin/bookings?f=cancelled" className={btnLight}>
              Done
            </Link>
          </div>
        </section>
      )}

      <div className="mb-4 flex flex-wrap gap-2" role="tablist" aria-label="Filter bookings">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            role="tab"
            aria-selected={filter === f.key}
            onClick={() => setFilter(f.key)}
            className="ops-filter"
          >
            {f.label}
            <span
              className="text-xs font-semibold tabular-nums opacity-70"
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
              className="ops-filter"
            >
              Clear search
            </button>
          )}
        </EmptyState>
      ) : (
        <ul className="ops-register">
          {list.map((b) => {
            const names = b.rooms.map((r) => roomNames[r.roomId] ?? r.roomId);
            const nights = Math.max(1, diffDays(datePart(b.start), datePart(b.end)));
            const transit = isTransitRequest(b);
            const suggestion = needsRoomSuggestions(b)
              ? (() => {
                  const rec = recommendRoomsForRequest({
                    rooms,
                    bookings,
                    blocks,
                    range: { start: b.start, end: b.end },
                    partySize: b.adults + b.children,
                    ignoreBookingId: b.id,
                    preferGroundFloor: prefersGroundFloor(b),
                    roomStatuses,
                  });
                  return rec.suggestions.length
                    ? `Suggested: ${rec.suggestions.slice(0, 3).map((x) => x.room.name.replace(/^Room\s+/i, "")).join(" · ")}`
                    : transit
                      ? "No room fits these hours — open for nearest options"
                      : "No room fits these dates — open for nearest options";
                })()
              : null;
            const { total, received, balance } = paymentSummary(b, payments);
            return (
              <li
                key={b.id}
                className="ops-row relative bg-[#fffdf7] px-4 py-3.5 pl-5"
              >
                <span
                  className={`absolute inset-y-0 left-0 w-[3px] ${
                    b.status === "pending" ? "bg-[#b07d1e]" : b.status === "confirmed" ? "bg-[#3d5c40]" : "bg-[#d9d1bf]"
                  }`}
                  aria-hidden
                />
                <Link href={`/admin/bookings/${b.id}`} className="block">
                  <div className="flex items-start justify-between gap-3">
                    <p className="flex min-w-0 items-center gap-2">
                      <span className="truncate text-base font-semibold">{b.name}</span>
                      {b.source === "simple" && <SimpleFormBadge />}
                    </p>
                    <StatusBadge status={b.status} />
                  </div>
                  <p className="mt-0.5 truncate text-sm font-medium text-[#34382f]">{names.length ? names.join(", ") : transit ? "Transit · room to be allotted" : "Room to be allotted"}</p>
                  {suggestion && <p className="mt-0.5 truncate text-sm font-medium text-[#3d5c40]">{suggestion}</p>}
                  {b.source === "simple" && b.approxArrival && (
                    <p className="mt-0.5 truncate text-sm text-[#5f6459]">
                      Approx arrival: {b.approxArrival} — confirm exact time on call
                      {b.needs?.length ? ` · Needs: ${b.needs.join(", ")}` : ""}
                    </p>
                  )}
                  <p className="mt-1 text-sm">
                    <span>
                      {fmtDate(datePart(b.start), "day")}, {fmtTime(timePart(b.start))} → {fmtDate(datePart(b.end), "day")},{" "}
                      {fmtTime(timePart(b.end))}
                      <span className="text-[#5f6459]"> · {transit ? "transit, few hours" : `${nights} night${nights === 1 ? "" : "s"}`}</span>
                    </span>
                  </p>
                  <p className="text-xs text-[#7c5a12]">
                    {fatemiLabel(datePart(b.start))} → {fatemiLabel(datePart(b.end))}
                  </p>
                  {total != null && total > 0 ? (
                    <p className="mt-1 text-sm text-[#5f6459]">
                      {money(total)}
                      {received > 0 && ` · received ${money(received)}`}
                      {b.status === "confirmed" && (balance ?? 0) > 0 && (
                        <span className="ops-status ml-2 text-[#8f3d31]">{money(balance)} due</span>
                      )}
                      {b.status === "confirmed" && balance === 0 && (
                        <span className="ops-status ml-2 text-[#3d5c40]">Paid</span>
                      )}
                    </p>
                  ) : (
                    b.status !== "cancelled" &&
                    !transit &&
                    !(b.source === "simple" && b.rooms.length === 0) && (
                      <p className="mt-1 text-sm font-medium text-[#8f3d31]">No price set yet</p>
                    )
                  )}
                  {b.status === "cancelled" && b.cancellation && (
                    <p className="mt-1 text-sm text-[#5f6459]">
                      {b.cancellation.reason} · Charge {money(b.cancellation.charge)} ·{" "}
                      <span className={b.cancellation.refundStatus === "pending" ? "font-semibold text-[#8f3d31]" : ""}>
                        {refundLabel(b.cancellation)}
                      </span>
                    </p>
                  )}
                </Link>
                <div className="mt-3 grid grid-cols-2 gap-2 sm:flex sm:[&>*]:flex-none sm:[&>*]:!px-5">
                  <WhatsAppBookingButton booking={b} roomNames={names} received={received} settings={messageSettings} />
                  {b.status === "pending" &&
                    (b.rooms.length === 0 ? (
                      <Link href={`/admin/bookings/${b.id}`} className={`${btnLight} !border-[#b07d1e] !bg-[#fbf3df]`}>
                        Allot a room
                      </Link>
                    ) : (
                      <button disabled={pending} onClick={() => act(b.id)} className={`${btnLight} !border-[#3d5c40] !bg-[#3d5c40] !text-white hover:!bg-[#314e34]`}>
                        <Check size={16} aria-hidden /> Confirm
                      </button>
                    ))}
                  {b.status !== "cancelled" && (
                    <button disabled={pending} onClick={() => setCancelTarget(b)} className={btnLight}>
                      <X size={16} aria-hidden /> Cancel
                    </button>
                  )}
                  <Link href={`/admin/bookings/${b.id}`} className={btnLight}>
                    <Pencil size={16} aria-hidden /> Edit
                  </Link>
                </div>
                {error?.id === b.id && (
                  <p role="alert" className="mt-3 rounded-lg border border-[#d8a99d] bg-[#f7e9e4] px-3 py-2 text-sm text-[#8f3d31]">
                    {error.text}
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {cancelTarget && (
        <CancelBookingDialog
          preview={{
            name: cancelTarget.name,
            phone: cancelTarget.phone,
            roomNames: cancelTarget.rooms.map((r) => roomNames[r.roomId] ?? r.roomId),
            start: cancelTarget.start,
            end: cancelTarget.end,
            total: paymentSummary(cancelTarget, payments).total,
            received: paymentSummary(cancelTarget, payments).received,
            status: cancelTarget.status === "confirmed" ? "confirmed" : "pending",
          }}
          today={today}
          arrivedState={arrivedStateOf(cancelTarget)}
          onClose={() => setCancelTarget(null)}
          onConfirm={async (input) => {
            const r = await cancelBooking(cancelTarget.id, input);
            if (!r.ok) return r;
            setCancelTarget(null);
            router.push(`/admin/bookings?f=cancelled&cancelled=${encodeURIComponent(cancelTarget.id)}`);
            router.refresh();
            return { ok: true };
          }}
        />
      )}
    </div>
  );
}
