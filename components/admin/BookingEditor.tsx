"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import type { AdminRoom } from "@/lib/data";
import type { Block, Booking, BookingStatus, ConfirmationMessageSettings, Payment, RateRule } from "@/lib/types";
import { cancelBooking, deleteBooking, saveBooking } from "@/app/admin/actions";
import CancelBookingDialog, { type ArrivedState } from "./CancelBookingDialog";
import CancellationSummary from "./CancellationSummary";
import { findConflicts, isTransitRequest, needsRoomSuggestions, prefersGroundFloor, recommendRoomsForRequest } from "@/lib/availability";
import { quote } from "@/lib/pricing";
import { addDays, datePart, fmtDT, fmtDate, fmtTime, joinDT, money, timePart } from "@/lib/time";
import { receivedFor } from "@/lib/payments";
import Link from "next/link";
import { fatemiLabel } from "@/lib/fatemi";
import WhatsAppBookingButton from "./WhatsAppBookingButton";
import { SimpleFormBadge, btnDark, btnLight, field } from "./Bits";

export type Prefill = { date?: string; roomId?: string };

const STATUSES: { key: BookingStatus; label: string; hint: string }[] = [
  { key: "pending", label: "Request", hint: "Not locked yet" },
  { key: "confirmed", label: "Confirmed", hint: "Locks the room" },
  { key: "cancelled", label: "Cancelled", hint: "Frees the room" },
];

export default function BookingEditor({
  rooms,
  bookings,
  blocks,
  rules,
  booking,
  payments = [],
  prefill,
  today,
  roomStatuses = {},
  messageSettings,
  arrivedState = "none",
}: {
  rooms: AdminRoom[];
  bookings: Booking[];
  blocks: Block[];
  rules: RateRule[];
  booking?: Booking;
  payments?: Payment[];
  prefill?: Prefill;
  today: string;
  roomStatuses?: Record<string, "ready" | "needs-cleaning">;
  messageSettings: ConfirmationMessageSettings;
  arrivedState?: ArrivedState;
}) {
  const router = useRouter();
  const [saving, startSave] = useTransition();
  const [error, setError] = useState("");
  const [cancelOpen, setCancelOpen] = useState(false);

  const [status, setStatus] = useState<BookingStatus>(booking?.status ?? "confirmed");
  const [name, setName] = useState(booking?.name ?? "");
  const [phone, setPhone] = useState(booking?.phone ?? "");
  const [its, setIts] = useState(booking?.its ?? "");
  const [city, setCity] = useState(booking?.city ?? "");
  const [inDate, setInDate] = useState(booking ? datePart(booking.start) : prefill?.date ?? today);
  const [inTime, setInTime] = useState(booking ? timePart(booking.start) : "");
  const [outDate, setOutDate] = useState(booking ? datePart(booking.end) : addDays(prefill?.date ?? today, 1));
  const [outTime, setOutTime] = useState(booking ? timePart(booking.end) : "");
  const [adults, setAdults] = useState(booking?.adults ?? 1);
  const [children, setChildren] = useState(booking?.children ?? 0);
  const [advance, setAdvance] = useState(booking?.advance ?? 0);
  const hasPaymentEntries = payments.length > 0;
  const received = booking ? receivedFor(booking, payments) : advance;
  const [notes, setNotes] = useState(booking?.notes ?? "");
  const [picked, setPicked] = useState<string[]>(booking?.rooms.map((r) => r.roomId) ?? (prefill?.roomId ? [prefill.roomId] : []));
  // Amounts the owner typed by hand. Everything else follows the price rules.
  const [manual, setManual] = useState<Record<string, string>>(
    Object.fromEntries((booking?.rooms ?? []).map((r) => [r.roomId, r.amount == null ? "" : String(r.amount)])),
  );
  const touched = useRef(new Set<string>(booking ? booking.rooms.map((r) => r.roomId) : []));
  // A transit request arrives roomless; the agreed few-hours charge is typed
  // by hand and kept when the owner switches between suggested rooms.
  const [transitCharge, setTransitCharge] = useState("");
  const wasTransit = booking ? isTransitRequest(booking) : false;
  const isSimple = booking?.source === "simple";
  // Roomless pending simple-form requests get suggestions at any length;
  // transit requests only while they stay same-day.
  const wantsSuggestions = booking ? needsRoomSuggestions(booking) : false;

  // No standard times: a new booking starts with blank times and the exact
  // arrival/departure must be entered. Existing bookings keep stored times.
  const start = inDate && inTime ? joinDT(inDate, inTime) : "";
  const end = outDate && outTime ? joinDT(outDate, outTime) : "";
  const validRange = !!start && !!end && end > start;

  const info = useMemo(() => {
    return Object.fromEntries(
      rooms.map((r) => {
        const conflict = validRange ? findConflicts(r.id, { start, end }, bookings, blocks, booking?.id)[0] : undefined;
        const q = validRange ? quote(r.id, start, end, r.baseRate, rules) : null;
        return [r.id, { conflict, auto: q?.total ?? null }];
      }),
    );
  }, [rooms, validRange, start, end, bookings, blocks, rules, booking?.id]);

  const isTransit = wasTransit && validRange && datePart(start) === datePart(end);
  const showSuggestions = validRange && wantsSuggestions;
  const recommendations = useMemo(
    () =>
      showSuggestions
        ? recommendRoomsForRequest({
            rooms,
            bookings,
            blocks,
            range: { start, end },
            partySize: (Number(adults) || 0) + (Number(children) || 0),
            ignoreBookingId: booking?.id,
            preferGroundFloor: booking ? prefersGroundFloor(booking) : false,
            roomStatuses,
          })
        : null,
    [showSuggestions, rooms, bookings, blocks, start, end, adults, children, booking?.id, roomStatuses],
  );
  const pickedConflict = picked.some((id) => info[id]?.conflict);

  const amountOf = (id: string): number | null => {
    // Never auto-fill a nightly rate for a few-hours transit stay.
    if (isTransit) return transitCharge === "" ? null : Number(transitCharge);
    if (touched.current.has(id)) {
      const v = manual[id];
      return v === "" || v == null ? null : Number(v);
    }
    return info[id]?.auto ?? null;
  };
  const total = picked.reduce((s, id) => s + (amountOf(id) ?? 0), 0);

  function toggle(id: string) {
    if (isTransit) {
      // One room for a transit stay: picking another replaces the first.
      setPicked((p) => (p.includes(id) ? [] : [id]));
      return;
    }
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  }

  function useSuggestedRoom(id: string) {
    setPicked([id]);
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    // Setting Cancelled here goes through the same cancel flow as the list,
    // unless the booking is already cancelled and details are being edited.
    if (status === "cancelled" && booking?.status !== "cancelled") {
      if (!start || !end) {
        setError("Enter the exact check-in and check-out times first.");
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }
      setCancelOpen(true);
      return;
    }
    if (!start || !end) {
      setError("Enter the exact check-in and check-out times. They can be at any time — there is no fixed check-in or checkout time.");
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    startSave(async () => {
      const r = await saveBooking({
        id: booking?.id,
        status,
        name,
        phone,
        its,
        city,
        rooms: picked.map((id) => ({ roomId: id, amount: amountOf(id) })),
        start,
        end,
        adults,
        children,
        advance,
        notes,
      });
      if (!r.ok) {
        setError(r.error);
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }
      router.push(
        status === "confirmed" && r.id
          ? `/admin/bookings?f=upcoming&confirmed=${encodeURIComponent(r.id)}`
          : status === "pending"
            ? "/admin/bookings?f=requests"
            : "/admin/bookings?f=upcoming",
      );
      router.refresh();
    });
  }

  function remove() {
    if (!booking || !confirm("Delete this booking for good? To keep a record, choose Cancelled instead.")) return;
    startSave(async () => {
      const r = await deleteBooking(booking.id);
      if (!r.ok) return setError(r.error);
      router.push("/admin/bookings");
      router.refresh();
    });
  }

  const lbl = "mb-1.5 block text-sm font-medium";
  const sec = "rounded-lg border border-[#d9d1bf] bg-[#fffdf7] p-4 md:p-5";

  return (
    <form onSubmit={submit} className="space-y-4 pb-28">
      {error && (
        <p role="alert" className="rounded-lg border border-[#d8a99d] bg-[#f7e9e4] px-4 py-3 text-[#8f3d31]">
          {error}
        </p>
      )}

      {isSimple && booking && (
        <section className="rounded-lg border border-[#b9ae94] bg-[#fbf3df] px-4 py-3" aria-label="Simple form request">
          <p className="flex flex-wrap items-center gap-2 font-semibold">
            Simple form request <SimpleFormBadge />
          </p>
          <p className="mt-1 text-sm leading-relaxed text-[#454a40]">
            The guest did not choose a room. Allot a room below, then call them to confirm.
            {booking.approxArrival && (
              <> Approx arrival: <b>{booking.approxArrival}</b>.</>
            )}
            {booking.approxLeaving ? (
              <> Approx leaving (same day): <b>{booking.approxLeaving}</b>.</>
            ) : (
              <> Only the leaving day was given.</>
            )}{" "}
            The times in Dates are placeholders from those choices — confirm the exact arrival and leaving times on
            the call and correct them here before confirming.
            {booking.needs?.length ? (
              <> Needs: <b>{booking.needs.join(", ")}</b>.</>
            ) : null}
          </p>
        </section>
      )}

      {booking?.status === "cancelled" && booking.cancellation && (
        <CancellationSummary
          booking={booking}
          cancellation={booking.cancellation}
          roomNames={booking.rooms.map((r) => rooms.find((room) => room.id === r.roomId)?.name ?? r.roomId)}
          received={received}
          settings={messageSettings}
          today={today}
        />
      )}

      <section className={sec}>
        <p className={lbl}>Status</p>
        <div className="grid grid-cols-3 gap-2">
          {STATUSES.map((s) => (
            <button
              type="button"
              key={s.key}
              aria-pressed={status === s.key}
              onClick={() => setStatus(s.key)}
              className={`min-h-14 rounded-lg border px-2 py-2 text-center ${
                status === s.key ? "border-[#22251f] bg-[#22251f] text-white" : "border-[#c9bfa6] bg-white hover:bg-[#faf6ea]"
              }`}
            >
              <span className="block text-sm font-medium">{s.label}</span>
              <span className={`block text-xs ${status === s.key ? "text-white/70" : "text-[#5f6459]"}`}>{s.hint}</span>
            </button>
          ))}
        </div>
        {status === "cancelled" && booking?.status !== "cancelled" && (
          <p className="mt-2 text-sm text-[#5f6459]">
            Saving will open the cancel flow first — reason, cancellation charge and refund — before anything is cancelled.
          </p>
        )}
        {booking?.status === "cancelled" && status === "confirmed" && (
          <p className="mt-2 text-sm text-[#5f6459]">
            Re-confirming rechecks the room and the 2-hour housekeeping gap. The earlier cancellation stays in the record.
          </p>
        )}
      </section>

      <section className={`${sec} space-y-4`}>
        <h2 className="text-lg">Guest</h2>
        <div>
          <label className={lbl} htmlFor="g-name">Name</label>
          <input id="g-name" className={field} value={name} onChange={(e) => setName(e.target.value)} required autoComplete="off" />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={lbl} htmlFor="g-phone">WhatsApp number</label>
            <input id="g-phone" className={field} inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="off" />
          </div>
          <div>
            <label className={lbl} htmlFor="g-its">ITS number</label>
            <input id="g-its" className={field} inputMode="numeric" value={its} onChange={(e) => setIts(e.target.value)} autoComplete="off" />
          </div>
        </div>
        <div>
          <label className={lbl} htmlFor="g-city">City</label>
          <input id="g-city" className={field} value={city} onChange={(e) => setCity(e.target.value)} autoComplete="off" />
        </div>
      </section>

      <section className={`${sec} space-y-4`}>
        <h2 className="text-lg">Dates</h2>
        <p className="-mt-2 text-sm text-[#5f6459]">Check-in and checkout can be at any time — enter the guest’s exact times. Consecutive confirmed bookings on the same room need a 2-hour housekeeping gap between them.</p>
        <div className="grid grid-cols-[minmax(0,1fr)_8.25rem] gap-3">
          <div>
            <label className={lbl} htmlFor="d-in">Check-in</label>
            <input id="d-in" type="date" className={field} value={inDate} required
              onChange={(e) => {
                setInDate(e.target.value);
                if (!e.target.value) return;
                // A transit request stays same-day unless the owner
                // deliberately changes the check-out date below.
                if (wasTransit && outDate === inDate) setOutDate(e.target.value);
                else if (!outDate || outDate < e.target.value) setOutDate(addDays(e.target.value, 1));
              }} />
            {inDate && <p className="mt-1 text-xs text-[#7c5a12]">{fatemiLabel(inDate)}</p>}
          </div>
          <div>
            <label className={lbl} htmlFor="t-in">Time</label>
            <input id="t-in" type="time" className={field} value={inTime} onChange={(e) => setInTime(e.target.value)} required />
          </div>
          <div>
            <label className={lbl} htmlFor="d-out">Check-out</label>
            <input id="d-out" type="date" className={field} min={inDate || undefined} value={outDate} onChange={(e) => setOutDate(e.target.value)} required />
            {outDate && <p className="mt-1 text-xs text-[#7c5a12]">{fatemiLabel(outDate)}</p>}
          </div>
          <div>
            <label className={lbl} htmlFor="t-out">Time</label>
            <input id="t-out" type="time" className={field} value={outTime} onChange={(e) => setOutTime(e.target.value)} required />
          </div>
        </div>
        {(!inTime || !outTime) && <p className="text-sm text-[#5f6459]">Enter both exact times to see which rooms are free.</p>}
        {start && end && !validRange && <p className="text-sm text-[#8f3d31]">Check-out must be after check-in.</p>}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={lbl} htmlFor="n-ad">Adults</label>
            <input id="n-ad" type="number" min={1} className={field} value={adults} onChange={(e) => setAdults(Number(e.target.value))} />
          </div>
          <div>
            <label className={lbl} htmlFor="n-ch">Children</label>
            <input id="n-ch" type="number" min={0} className={field} value={children} onChange={(e) => setChildren(Number(e.target.value))} />
          </div>
        </div>
      </section>

      <section className={sec}>
        <h2 className="text-lg">Rooms</h2>
        <p className="mb-3 text-sm text-[#5f6459]">
          {validRange ? "Rooms already taken for these dates and times are marked." : "Choose the dates and exact times first to see which rooms are free."}
        </p>

        {showSuggestions && recommendations && (
          <div className="mb-5">
            <h3 className="text-base font-semibold">
              {isTransit
                ? "Suggested rooms for this transit request"
                : isSimple
                  ? "Suggested rooms for this simple-form request"
                  : "Suggested rooms for this request"}
            </h3>
            <p className="mt-0.5 text-sm text-[#5f6459]">
              Ranked for{" "}
              {datePart(start) === datePart(end)
                ? `${fmtTime(inTime)} to ${fmtTime(outTime)}`
                : `${fmtDate(datePart(start), "day")} to ${fmtDate(datePart(end), "day")}`}{" "}
              · {(Number(adults) || 0) + (Number(children) || 0)} guest
              {(Number(adults) || 0) + (Number(children) || 0) === 1 ? "" : "s"}. Smallest room that fits first, keeping all-day-free
              rooms for overnight guests.{" "}
              {isTransit
                ? "Pick one, enter the agreed transit charge, then set the status to Confirmed."
                : "Pick one, check the amount (price list is filled in and can be edited), then set the status to Confirmed."}
            </p>
            {recommendations.suggestions.length > 0 ? (
              <ol className="ops-register mt-3">
                {recommendations.suggestions.map((sug) => {
                  const selected = picked.includes(sug.room.id);
                  return (
                    <li
                      key={sug.room.id}
                      className={`grid grid-cols-[2rem_minmax(0,1fr)] items-center gap-x-3 gap-y-2 px-3 py-3 sm:grid-cols-[2rem_minmax(0,1fr)_auto] ${
                        selected ? "bg-[#eef0e6]" : "bg-[#fffdf7]"
                      } ${sug.rank > 3 ? "opacity-90" : ""}`}
                    >
                      <span className="text-sm font-bold tabular-nums text-[#7a7e72]">{sug.rank}</span>
                      <span className="min-w-0">
                        <span className="block font-semibold">
                          {sug.room.name.replace(/^Room\s+/i, "")}
                          <span className="ml-2 text-sm font-normal text-[#5f6459]">
                            {sug.room.typeLabel} · {sug.room.floor} · sleeps {sug.room.sleeps}
                          </span>
                        </span>
                        <span className={`mt-0.5 block text-sm ${sug.fitsParty ? "text-[#5f6459]" : "font-medium text-[#8f3d31]"}`}>
                          {sug.reasons.join(" · ")}
                        </span>
                      </span>
                      <button
                        type="button"
                        onClick={() => useSuggestedRoom(sug.room.id)}
                        aria-pressed={selected}
                        className={`col-start-2 min-h-11 rounded-lg border px-4 py-2 text-sm font-semibold sm:col-start-auto ${
                          selected
                            ? "border-[#3d5c40] bg-[#3d5c40] text-white"
                            : "border-[#3d5c40] bg-white text-[#3d5c40] hover:bg-[#eef0e6]"
                        }`}
                      >
                        {selected ? "Selected" : "Use this room"}
                      </button>
                    </li>
                  );
                })}
              </ol>
            ) : (
              <div className="mt-3 rounded-lg border border-[#d8a99d] bg-[#f7e9e4] px-4 py-3">
                <p className="font-semibold text-[#8f3d31]">No room fits {isTransit ? "these hours" : "these dates and times"}.</p>
                <p className="mt-0.5 text-sm text-[#5f6459]">Nearest options, and what would have to change:</p>
                <ul className="mt-2 space-y-2">
                  {recommendations.alternatives.map((alt) => (
                    <li key={alt.room.id} className="text-sm">
                      <b>{alt.room.name.replace(/^Room\s+/i, "")}</b>
                      <span className="text-[#5f6459]"> · {alt.room.typeLabel} · {alt.room.floor} · sleeps {alt.room.sleeps}</span>
                      <span className="block">{alt.reason}</span>
                      {alt.shift && <span className="block font-medium">{alt.shift}</span>}
                    </li>
                  ))}
                </ul>
                <p className="mt-2 text-sm text-[#5f6459]">Change the times above and the suggestions will update.</p>
              </div>
            )}
            <p className="mt-3 text-sm text-[#5f6459]">All rooms, for manual choice:</p>
          </div>
        )}
        <ul className="ops-register">
          {rooms.map((r) => {
            const on = picked.includes(r.id);
            const i = info[r.id];
            const taken = !!i?.conflict;
            return (
              <li key={r.id} className={`px-3 py-2.5 ${on ? "bg-[#eef0e6]" : "bg-[#fffdf7]"} ${taken && !on ? "opacity-70" : ""}`}>
                <label className="flex min-h-11 cursor-pointer items-center gap-3">
                  <input type="checkbox" className="h-5 w-5 accent-[#3d5c40]" checked={on} disabled={!on && (showSuggestions ? taken || !r.active : taken && status === "confirmed")} onChange={() => toggle(r.id)} />
                  <span className="flex-1">
                    <span className="block font-medium">
                      {r.name} {!r.active && <span className="text-xs text-[#5f6459]">(switched off)</span>}
                    </span>
                    <span className="block text-xs text-[#5f6459]">
                      {r.typeLabel} · {r.floor}
                    </span>
                  </span>
                  {validRange && (
                    <span className={`ops-status ${taken ? "text-[#8f3d31]" : "text-[#3d5c40]"}`}>
                      {taken ? (i.conflict!.reason === "buffer" ? "Housekeeping" : "Taken") : "Free"}
                    </span>
                  )}
                </label>
                {taken && (
                  <p className="mt-1 pl-8 text-xs text-[#8f3d31]">
                    {i.conflict!.reason === "buffer"
                      ? i.conflict!.earliestArrival
                        ? `Needs 2 hours for housekeeping after checkout — earliest arrival ${fmtTime(timePart(i.conflict!.earliestArrival))}`
                        : `Needs 2 hours for housekeeping before the next arrival — latest checkout ${fmtTime(timePart(i.conflict!.latestCheckout!))}`
                      : `${i.conflict!.kind === "booking" ? `Booked by ${i.conflict!.label}` : `Locked: ${i.conflict!.label}`}, ${fmtDT(i.conflict!.start)} to ${fmtDT(i.conflict!.end)}`}
                  </p>
                )}
                {on && (
                  <div className="mt-2 flex items-center gap-2 pl-8">
                    <label htmlFor={`amt-${r.id}`} className="whitespace-nowrap text-sm text-[#5f6459]">Amount ₹</label>
                    <input
                      id={`amt-${r.id}`}
                      type="number"
                      min={0}
                      inputMode="numeric"
                      className="min-h-11 w-32 rounded-lg border border-[#c9bfa6] px-3 py-2 text-base tabular-nums focus:border-[#3d5c40] focus:outline-none focus:ring-2 focus:ring-[#3d5c40]/25"
                      value={isTransit ? transitCharge : touched.current.has(r.id) ? manual[r.id] ?? "" : i?.auto ?? ""}
                      placeholder={isTransit ? "Transit charge" : "Not set"}
                      onChange={(e) => {
                        if (isTransit) {
                          setTransitCharge(e.target.value);
                          return;
                        }
                        touched.current.add(r.id);
                        setManual((m) => ({ ...m, [r.id]: e.target.value }));
                      }}
                    />
                    {isTransit && <span className="text-xs text-[#5f6459]">Enter the agreed transit charge.</span>}
                    {!isTransit && touched.current.has(r.id) && i?.auto != null && (
                      <button
                        type="button"
                        className="text-xs underline underline-offset-2"
                        onClick={() => {
                          touched.current.delete(r.id);
                          setManual((m) => ({ ...m, [r.id]: "" }));
                        }}
                      >
                        Use price list ({money(i.auto)})
                      </button>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      <section className={`${sec} space-y-4`}>
        <h2 className="text-lg">Payment</h2>
        <div className="flex items-baseline justify-between">
          <span className="text-[#5f6459]">Total</span>
          <span className="text-2xl font-semibold tabular-nums">{picked.length === 0 ? "—" : total > 0 ? money(total) : "Not priced"}</span>
        </div>
        {picked.length > 0 && total === 0 && (
          <p className="text-sm text-[#8f3d31]">
            {isTransit
              ? "Enter the agreed transit charge above before confirming."
              : "No price is set for the chosen room(s) yet. Type an amount above, or set prices on the Prices page."}
          </p>
        )}
        {status === "confirmed" && pickedConflict && (
          <p role="alert" className="text-sm font-medium text-[#8f3d31]">
            A chosen room clashes with another booking or lock for these times, including the 2-hour housekeeping gap. Pick a free room or change the times.
          </p>
        )}
        {total > 0 && received > total && (
          <p role="alert" className="text-sm text-[#8f3d31]">Money received is more than the total — check the amounts before saving.</p>
        )}
        {hasPaymentEntries ? (
          <div className="rounded-lg border border-[#e3dbc8] bg-[#faf6ea] px-4 py-3 text-sm">
            <span className="font-medium">Received so far: {money(received)}.</span>{" "}
            <span className="text-[#5f6459]">Payment entries are managed in</span>{" "}
            <Link href="/admin/payments" className="font-medium underline underline-offset-2">Payments</Link>
            <span className="text-[#5f6459]">, so this total cannot be edited here.</span>
          </div>
        ) : (
          <div>
            <label className={lbl} htmlFor="p-adv">Advance received ₹</label>
            <input id="p-adv" type="number" min={0} inputMode="numeric" className={field} value={advance} onChange={(e) => setAdvance(Number(e.target.value))} />
            <p className="mt-1 text-xs text-[#5f6459]">Later payments can be recorded one by one in Payments.</p>
          </div>
        )}
        <div className="flex items-baseline justify-between">
          <span className="text-[#5f6459]">Balance</span>
          <span className="font-medium">{money(Math.max(0, total - received))}</span>
        </div>
        <div>
          <label className={lbl} htmlFor="p-notes">Notes</label>
          <textarea id="p-notes" rows={3} className={field} value={notes} onChange={(e) => setNotes(e.target.value)} />
        </div>
      </section>

      {booking && (
        <div>
          <div className="flex flex-wrap gap-2">
            <WhatsAppBookingButton
              booking={booking}
              roomNames={booking.rooms.map((r) => rooms.find((room) => room.id === r.roomId)?.name ?? r.roomId)}
              received={received}
              settings={messageSettings}
            />
            <button type="button" onClick={remove} disabled={saving} className={`${btnLight} text-[#8f3d31]`}>
              <Trash2 size={16} aria-hidden /> Delete
            </button>
          </div>
          {booking.status === "confirmed" && !booking.phone && (
            <p className="mt-2 text-sm font-medium text-[#7c5a12]">
              Add a WhatsApp number above and save before sending the confirmation.
            </p>
          )}
          {booking.status === "confirmed" && booking.rooms.some((r) => r.amount == null) && (
            <p className="mt-2 text-sm font-medium text-[#7c5a12]">
              Price is not set yet. Sending now will say “Total: To be confirmed” and will not show a balance.
            </p>
          )}
          {booking.status !== "confirmed" && status === "confirmed" && (
            <p className="mt-2 text-sm text-[#5f6459]">Save and lock the room first; the next screen will show Send confirmation.</p>
          )}
        </div>
      )}

      <div className="fixed inset-x-0 bottom-16 z-20 border-t border-[#b9ae94] bg-[#fffdf7] p-3 md:bottom-0 md:left-60">
        <div className="mx-auto flex max-w-3xl items-center gap-3">
          <button type="button" onClick={() => router.back()} className={btnLight}>
            Back
          </button>
          {picked.length > 0 && (
            <p className="hidden text-sm text-[#5f6459] sm:block">
              {picked.length} room{picked.length === 1 ? "" : "s"} · {total > 0 ? money(total) : "not priced"}
              {total > 0 && advance > 0 && ` · ${money(Math.max(0, total - received))} due`}
            </p>
          )}
          <button type="submit" disabled={saving || (picked.length === 0 && status === "confirmed") || (status === "confirmed" && pickedConflict) || (total > 0 && received > total)} className={`${btnDark} flex-1`}>
            {saving ? "Saving..." : status === "confirmed" ? "Save and lock rooms" : status === "cancelled" && booking?.status !== "cancelled" ? "Continue to cancel" : "Save"}
          </button>
        </div>
      </div>

      {cancelOpen && (
        <CancelBookingDialog
          preview={{
            name: name || booking?.name || "Guest",
            phone,
            roomNames: picked.map((id) => rooms.find((r) => r.id === id)?.name ?? id),
            start,
            end,
            total: picked.length > 0 && picked.every((id) => amountOf(id) != null) ? total : null,
            received: hasPaymentEntries ? received : advance,
            status: booking?.status === "confirmed" ? "confirmed" : "pending",
          }}
          today={today}
          arrivedState={arrivedState}
          onClose={() => setCancelOpen(false)}
          onConfirm={async (input) => {
            // Save the edited details first (without cancelling), then cancel
            // through the same server flow so the snapshot matches the form.
            const saved = await saveBooking({
              id: booking?.id,
              status: booking?.status === "confirmed" ? "confirmed" : "pending",
              name,
              phone,
              its,
              city,
              rooms: picked.map((id) => ({ roomId: id, amount: amountOf(id) })),
              start,
              end,
              adults,
              children,
              advance,
              notes,
            });
            if (!saved.ok) return saved;
            const id = saved.id ?? booking?.id;
            if (!id) return { ok: false, error: "Could not save this booking. Try again." };
            const r = await cancelBooking(id, input);
            if (!r.ok) return r;
            setCancelOpen(false);
            router.push(`/admin/bookings?f=cancelled&cancelled=${encodeURIComponent(id)}`);
            router.refresh();
            return { ok: true };
          }}
        />
      )}
    </form>
  );
}
