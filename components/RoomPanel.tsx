"use client";

import Link from "next/link";
import { Check, CircleCheck, CircleX } from "lucide-react";
import type { Room } from "@/lib/rooms";
import type { RateRule } from "@/lib/types";
import type { Busy } from "@/lib/public-data";
import { useBooking } from "@/lib/booking-context";
import DateField from "./DateField";
import { hijriLabel, nightsBetween, todayISO } from "@/lib/hijri";
import { isTime, nextFreeDate, priceSummary, roomAvailability, stayQuote } from "@/lib/public-pricing";
import { fmtDate, fmtTime, money, todayIST } from "@/lib/time";

const field = "min-h-12 w-full rounded-xl border-0 bg-white px-3.5 text-base text-ink focus:outline-none focus:ring-4 focus:ring-brass/30 md:rounded-2xl md:bg-white/95 md:shadow-inner";

export default function RoomPanel({ room, rules, busy }: { room: Room; rules: RateRule[]; busy: Busy[] }) {
  const b = useBooking();
  const on = b.selected.includes(room.id);
  const today = todayISO();
  const hasDates = !!b.checkIn && !!b.checkOut && b.checkOut > b.checkIn;
  const nights = hasDates ? nightsBetween(b.checkIn, b.checkOut) : 0;
  const inTime = b.arrival;
  const outTime = b.departure;
  const hasTimes = isTime(inTime) && isTime(outTime);
  const availability = hasDates ? roomAvailability(busy, room.id, b.checkIn, b.checkOut, b.arrival, b.departure) : "unknown";
  const taken = availability === "busy";
  const q = stayQuote(room.id, room.rate, rules, b.checkIn, b.checkOut);
  const s = priceSummary(room.id, room.rate, rules, todayIST());
  const base = s.base ?? s.low;
  const again = taken ? nextFreeDate(busy, room.id, b.checkIn, nights, b.arrival, b.departure) : null;

  const when = (d: string, t: string) => `${fmtDate(d, "day")}, ${fmtTime(t)}`;

  return (
    <aside className="navy-panel self-start rounded-[1.5rem] p-5 text-white shadow-card ring-1 ring-brass/25 md:rounded-[2rem] md:p-7 md:shadow-raised lg:sticky lg:top-24">
      <h2 className="font-display text-[1.7rem] text-brass md:text-3xl">Check availability</h2>
      {base != null && (
        <p className="mt-1 text-sm text-white/70">
          {money(base)} a night{s.high != null && s.high > base ? `, up to ${money(s.high)} on weekends and festivals` : ""}
        </p>
      )}

      <div className="mt-5 space-y-4">
        <div>
          <p className="mb-1 text-xs font-medium text-white/70">Arrival</p>
          <div className="grid grid-cols-[minmax(0,1fr)_7.75rem] gap-2 md:grid-cols-[minmax(0,1fr)_8.25rem]">
            <DateField label="Arrival date" value={b.checkIn} min={today} onChange={b.setCheckIn} className={field} />
            <input type="time" aria-label="Arrival time" value={inTime} onChange={(e) => b.setArrival(e.target.value)} className={`${field} !px-2 text-[15px]`} />
          </div>
          <span className="mt-1 block h-4 text-xs text-brass">{hijriLabel(b.checkIn)}</span>
        </div>
        <div>
          <p className="mb-1 text-xs font-medium text-white/70">Departure</p>
          <div className="grid grid-cols-[minmax(0,1fr)_7.75rem] gap-2 md:grid-cols-[minmax(0,1fr)_8.25rem]">
            <DateField label="Departure date" value={b.checkOut} min={b.checkIn || today} rangeFrom={b.checkIn} onChange={b.setCheckOut} className={field} />
            <input type="time" aria-label="Departure time" value={outTime} onChange={(e) => b.setDeparture(e.target.value)} className={`${field} !px-2 text-[15px]`} />
          </div>
          <span className="mt-1 block h-4 text-xs text-brass">{hijriLabel(b.checkOut)}</span>
        </div>
      </div>

      <div role="status" aria-live="polite" className="mt-3">
        {!hasDates || !hasTimes ? (
          <p className="rounded-xl bg-white/10 px-4 py-3 text-sm text-white/80">
            {taken
              ? "This room is booked for some of those nights. Try other dates."
              : "Check in and out at any time — choose your arrival and departure dates and times to see if this room is free. We keep a 2-hour housekeeping gap between guests."}
          </p>
        ) : taken ? (
          <div className="rounded-xl bg-rust/25 px-4 py-3 text-sm">
            <p className="flex items-center gap-2 font-semibold"><CircleX size={18} aria-hidden /> Not available</p>
            <p className="mt-1 text-white/85">{room.name} is not available for {when(b.checkIn, inTime)} to {when(b.checkOut, outTime)}, including the 2-hour housekeeping gap between guests.</p>
            {again && <p className="mt-1 text-white/85">Free for {nights} night{nights === 1 ? "" : "s"} from {fmtDate(again, "day")}.</p>}
          </div>
        ) : (
          <div className="rounded-xl bg-palm/40 px-4 py-3 text-sm">
            <p className="flex items-center gap-2 font-semibold"><CircleCheck size={18} aria-hidden /> Available</p>
            <p className="mt-1 text-white/90">
              {when(b.checkIn, inTime)} to {when(b.checkOut, outTime)}, {nights} night{nights === 1 ? "" : "s"}
              {q && q.total != null ? `, about ${money(q.total)}` : ""}.
            </p>
          </div>
        )}
      </div>

      {!taken && (
        <button
          onClick={() => b.toggleRoom(room.id)}
          aria-pressed={on}
          className={`mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-full font-semibold transition-colors ${
            on ? "bg-palm text-white" : "bg-brass text-ink hover:bg-white"
          }`}
        >
          {on ? (
            <>
              <Check size={18} aria-hidden /> In your request
            </>
          ) : (
            "Add to request"
          )}
        </button>
      )}
      {b.selected.length > 0 && (
        <Link href="/book" className="mt-3 flex min-h-12 w-full items-center justify-center rounded-full border border-white/40 font-medium hover:bg-white/10">
          Send request for {b.selected.length} room{b.selected.length === 1 ? "" : "s"}
        </Link>
      )}
      <p className="mt-4 text-sm text-white/65">Nothing is held until we confirm with you on WhatsApp.</p>
    </aside>
  );
}
