"use client";

import Link from "next/link";
import { Check, CircleCheck, CircleX } from "lucide-react";
import type { Room } from "@/lib/rooms";
import type { RateRule } from "@/lib/types";
import type { Busy } from "@/lib/public-data";
import { ADMIN } from "@/lib/admin-config";
import { useBooking } from "@/lib/booking-context";
import { hijriLabel, todayISO } from "@/lib/hijri";
import { nextFreeDate, priceSummary } from "@/lib/public-pricing";
import { DAY_USE, dayUsePrice, priceWindow, stayWindow, windowBusy } from "@/lib/stay";
import StayTypeSwitch from "./StayTypeSwitch";
import { fmtDate, fmtTime, money, todayIST } from "@/lib/time";

const field = "w-full rounded-xl border-0 bg-white px-3 text-base text-ink";

export default function RoomPanel({ room, rules, busy, dayPct }: { room: Room; rules: RateRule[]; busy: Busy[]; dayPct: number }) {
  const b = useBooking();
  const on = b.selected.includes(room.id);
  const today = todayISO();
  const win = stayWindow(b.checkIn, b.checkOut, b.arrival, b.departure);
  const w = win && win.ok ? win.w : null;
  const day = b.dayUse;
  const nights = w && w.kind === "night" ? w.nights : 0;
  const inTime = b.arrival || (day ? DAY_USE.defaultStart : ADMIN.checkInTime);
  const outTime = b.departure || (day ? DAY_USE.defaultEnd : ADMIN.checkOutTime);
  const taken = !!w && windowBusy(busy, room.id, w);
  const price = w ? priceWindow(room.id, room.rate, rules, w, dayPct) : null;
  const s = priceSummary(room.id, room.rate, rules, todayIST());
  const base = s.base ?? s.low;
  const again = taken && w && w.kind === "night" ? nextFreeDate(busy, room.id, b.checkIn, nights, b.arrival, b.departure) : null;
  const hours = w ? Math.round(w.hours * 10) / 10 : 0;

  const when = (d: string, t: string) => `${fmtDate(d, "day")}, ${fmtTime(t)}`;

  return (
    <aside className="self-start rounded-3xl bg-ink p-6 text-white lg:sticky lg:top-24">
      <h2 className="font-display text-3xl text-brass">Check availability</h2>
      {base != null && (
        <p className="mt-1 text-sm text-white/70">
          {money(base)} a night{s.high != null && s.high > base ? `, up to ${money(s.high)} on weekends and festivals` : ""}. Day use from {money(dayUsePrice(room.id, todayIST(), base, [], dayPct))}.
        </p>
      )}

      <StayTypeSwitch tone="dark" className="mt-4" />

      <div className="mt-5 space-y-4">
        <div>
          <p className="mb-1 text-xs font-medium text-white/70">{day ? "Date and arrival time" : "Arrival"}</p>
          <div className="grid grid-cols-[minmax(0,1fr)_8.25rem] gap-2">
            <input
              type="date"
              aria-label="Arrival date"
              min={today}
              value={b.checkIn}
              onChange={(e) => b.setCheckIn(e.target.value)}
              className={field}
            />
            <input type="time" aria-label="Arrival time" value={inTime} onChange={(e) => b.setArrival(e.target.value)} className={`${field} !px-2 text-[15px]`} />
          </div>
          <span className="mt-1 block h-4 text-xs text-brass">{hijriLabel(b.checkIn)}</span>
        </div>
        {day ? (
          <div>
            <p className="mb-1 text-xs font-medium text-white/70">Leave by</p>
            <input type="time" aria-label="Leave by" value={outTime} onChange={(e) => b.setDeparture(e.target.value)} className={`${field} !px-3`} />
            <span className="mt-1 block text-xs text-white/60">Same day, {DAY_USE.minHours} to {DAY_USE.maxHours} hours.</span>
          </div>
        ) : (
        <div>
          <p className="mb-1 text-xs font-medium text-white/70">Departure</p>
          <div className="grid grid-cols-[minmax(0,1fr)_8.25rem] gap-2">
            <input type="date" aria-label="Departure date" min={b.checkIn || today} value={b.checkOut} onChange={(e) => b.setCheckOut(e.target.value)} className={field} />
            <input type="time" aria-label="Departure time" value={outTime} onChange={(e) => b.setDeparture(e.target.value)} className={`${field} !px-2 text-[15px]`} />
          </div>
          <span className="mt-1 block h-4 text-xs text-brass">{hijriLabel(b.checkOut)}</span>
        </div>
        )}
      </div>

      <div role="status" aria-live="polite" className="mt-3">
        {!b.checkIn || !b.checkOut ? (
          <p className="rounded-xl bg-white/10 px-4 py-3 text-sm text-white/80">
            {day
              ? `Choose the date and the hours you need the room. It is priced at ${dayPct}% of that day's night price.`
              : `Choose when you arrive and leave to see if this room is free. Usual times are ${fmtTime(ADMIN.checkInTime)} check-in and ${fmtTime(ADMIN.checkOutTime)} check-out.`}
          </p>
        ) : win && !win.ok ? (
          <p className="rounded-xl bg-rust/25 px-4 py-3 text-sm">{win.reason}</p>
        ) : taken ? (
          <div className="rounded-xl bg-rust/25 px-4 py-3 text-sm">
            <p className="flex items-center gap-2 font-semibold"><CircleX size={18} aria-hidden /> Not available</p>
            <p className="mt-1 text-white/85">
              {day
                ? `${room.name} is booked for part of ${fmtDate(b.checkIn, "day")}, ${fmtTime(inTime)} to ${fmtTime(outTime)}.`
                : `${room.name} is booked for part of ${when(b.checkIn, inTime)} to ${when(b.checkOut, outTime)}.`}
            </p>
            {again && <p className="mt-1 text-white/85">Free for {nights} night{nights === 1 ? "" : "s"} from {fmtDate(again, "day")}.</p>}
          </div>
        ) : (
          <div className="rounded-xl bg-palm/40 px-4 py-3 text-sm">
            <p className="flex items-center gap-2 font-semibold"><CircleCheck size={18} aria-hidden /> Available</p>
            <p className="mt-1 text-white/90">
              {day
                ? `${fmtDate(b.checkIn, "day")}, ${fmtTime(inTime)} to ${fmtTime(outTime)} (${hours} hours)`
                : `${when(b.checkIn, inTime)} to ${when(b.checkOut, outTime)}, ${nights} night${nights === 1 ? "" : "s"}`}
              {price && price.total != null ? `, about ${money(price.total)}` : ""}.
            </p>
          </div>
        )}
      </div>

      {!taken && !(win && !win.ok) && (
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
