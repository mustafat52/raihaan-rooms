"use client";

import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { Room } from "@/lib/rooms";
import type { RateRule } from "@/lib/types";
import type { Busy } from "@/lib/public-data";
import { useBooking } from "@/lib/booking-context";
import { nightPrice, describeQuote } from "@/lib/pricing";
import { isTime, nightBusy, rangeHasOccupiedNight, roomAvailability, stayQuote } from "@/lib/public-pricing";
import { nextWindow, rulePrice, ruleWhen } from "@/lib/rule-text";
import { fatemiLabel, fatemiSpan, toFatemi } from "@/lib/fatemi";
import { addDays, fmtDate, monthDates, monthLabel, money, shiftMonth, todayIST, weekdayOf } from "@/lib/time";

const DOW = ["S", "M", "T", "W", "T", "F", "S"];
const short = (n: number) => (n >= 10000 ? `${Math.round(n / 1000)}k` : n >= 1000 ? `${(n / 1000).toFixed(1).replace(/\.0$/, "")}k` : String(n));

/** What a night costs on every date, from the prices the owner has set. Tap two dates to price a stay. */
export default function PriceCalendar({ room, rules, busy }: { room: Room; rules: RateRule[]; busy: Busy[] }) {
  const b = useBooking();
  const today = todayIST();
  const [ym, setYm] = useState(today.slice(0, 7));
  const [note, setNote] = useState("");
  const base = room.rate;
  const mine = useMemo(() => rules.filter((r) => r.roomIds.length === 0 || r.roomIds.includes(room.id)), [rules, room.id]);
  const dates = monthDates(ym);
  const lead = weekdayOf(dates[0]);

  function pick(d: string) {
    setNote("");
    if (!b.checkIn || b.checkOut || d <= b.checkIn) {
      b.setCheckIn(d);
      b.setCheckOut("");
      return;
    }
    if (rangeHasOccupiedNight(busy, room.id, b.checkIn, d)) {
      setNote("This room is booked on some of those nights. Pick other dates.");
      b.setCheckIn(d);
      b.setCheckOut("");
      return;
    }
    b.setCheckOut(d);
  }

  const q = stayQuote(room.id, base, rules, b.checkIn, b.checkOut);
  const hasPrice = base !== null || mine.some((r) => r.mode === "set");
  const kinds = new Set(dates.map((d) => nightPrice(room.id, d, base, rules).rule?.kind));

  return (
    <section aria-labelledby="price-h">
      <h2 id="price-h" className="text-[2rem] md:text-3xl">Price by date</h2>
      <p className="mt-2 max-w-xl text-slate">
        {hasPrice ? "Tap your check-in date, then your check-out date to see what the stay costs. Check-in and checkout can be at any time; exact availability also depends on your times and the 2-hour housekeeping gap between guests." : "Prices for this room are not set yet. Send a request and we will reply with the rate."}
      </p>

      {hasPrice && (
        <div className="mt-5 max-w-xl">
          <div className="mb-3 flex items-center justify-between">
            <button aria-label="Previous month" disabled={ym <= today.slice(0, 7)} onClick={() => setYm(shiftMonth(ym, -1))} className="grid h-11 w-11 place-items-center rounded-full border border-line bg-white hover:bg-sand-2 disabled:opacity-30">
              <ChevronLeft size={20} />
            </button>
            <div className="text-center">
              <p className="font-display text-2xl leading-none">{monthLabel(ym)}</p>
              <p className="mt-1 text-xs text-gold">{fatemiSpan(dates[0], dates[dates.length - 1])}</p>
            </div>
            <button aria-label="Next month" disabled={ym >= shiftMonth(today.slice(0, 7), 12)} onClick={() => setYm(shiftMonth(ym, 1))} className="grid h-11 w-11 place-items-center rounded-full border border-line bg-white hover:bg-sand-2 disabled:opacity-30">
              <ChevronRight size={20} />
            </button>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-xs text-slate" aria-hidden>
            {DOW.map((d, i) => <div key={i} className="py-1">{d}</div>)}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {Array.from({ length: lead }).map((_, i) => <div key={`e${i}`} />)}
            {dates.map((d) => {
              const p = nightPrice(room.id, d, base, rules);
              const past = d < today;
              const taken = !past && nightBusy(busy, room.id, d);
              const special = p.rule?.kind === "weekday" ? "bg-amber-soft" : p.rule ? "bg-brass/35" : "bg-white";
              const inRange = !!b.checkIn && d >= b.checkIn && (b.checkOut ? d < b.checkOut : d === b.checkIn);
              const isOut = d === b.checkOut;
              const disabled = past || (taken && d !== b.checkIn && !(b.checkIn && !b.checkOut && d > b.checkIn));
              return (
                <button
                  key={d}
                  type="button"
                  disabled={past || (taken && !(b.checkIn && !b.checkOut && d > b.checkIn))}
                  onClick={() => pick(d)}
                  aria-pressed={inRange || isOut}
                  aria-label={`${fmtDate(d, "long")}, ${fatemiLabel(d)}, ${taken ? "booked" : p.price == null ? "no price" : money(p.price)}`}
                  className={`relative flex min-h-[3.4rem] flex-col md:min-h-[3.75rem] items-center justify-center rounded-lg border text-center ${
                    inRange ? "border-ink bg-ink text-white" : isOut ? "border-ink bg-white ring-1 ring-ink" : `border-line ${taken ? "bg-sand" : special}`
                  } ${past ? "opacity-35" : ""} ${disabled ? "" : "hover:border-ink"}`}
                >
                  <span className="text-sm font-medium leading-none">{Number(d.slice(8))}</span>
                  <span className={`mt-0.5 text-[10px] leading-none ${inRange ? "text-white/70" : "text-gold"}`}>{toFatemi(d).d}</span>
                  {taken ? (
                    <span className="mt-1 text-[10px] leading-none text-slate">Booked</span>
                  ) : (
                    <span className={`mt-1 text-[11px] font-medium leading-none ${inRange ? "text-brass" : ""}`}>
                      {isOut ? "Out" : p.price == null ? "" : short(p.price)}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate" aria-label="Colour key">
            <li><span className="mr-1 inline-block h-3 w-3 rounded border border-line bg-white align-middle" />Usual price</li>
            {kinds.has("weekday") && <li><span className="mr-1 inline-block h-3 w-3 rounded bg-amber-soft align-middle" />Weekend price</li>}
            {(kinds.has("hijri") || kinds.has("dates")) && <li><span className="mr-1 inline-block h-3 w-3 rounded bg-brass/35 align-middle" />Festival or special dates</li>}
            <li><span className="mr-1 inline-block h-3 w-3 rounded bg-sand align-middle" />Booked</li>
          </ul>

          <div className="mt-5 rounded-[1.25rem] bg-ink p-4 text-white md:rounded-2xl md:p-5" aria-live="polite">
            {note && <p className="mb-2 text-sm text-brass">{note}</p>}
            {q ? (
              <>
                <p className="text-sm text-white/70">
                  {fmtDate(b.checkIn, "day")} to {fmtDate(b.checkOut, "day")}
                  {roomAvailability(busy, room.id, b.checkIn, b.checkOut, b.arrival, b.departure) === "busy"
                    ? " — not available at your chosen times"
                    : isTime(b.arrival) && isTime(b.departure)
                      ? " — available at your chosen times"
                      : " — add arrival/departure times above to check exact availability"}
                </p>
                <p className="mt-1 font-display text-[2rem] text-brass md:text-4xl">{q.total == null ? "Rate on request" : money(q.total)}</p>
                <p className="mt-1 text-sm text-white/75">{describeQuote(q, (n) => (n == null ? "?" : money(n)))}</p>
              </>
            ) : (
              <p className="text-white/80">{b.checkIn ? `Check-in ${fmtDate(b.checkIn, "day")}. Now tap your check-out date.` : "Choose your dates to see the total."}</p>
            )}
          </div>
        </div>
      )}

      {hasPrice && (
        <div className="mt-8 max-w-xl">
          <h3 className="text-[1.4rem] md:text-2xl">Price list</h3>
          <dl className="mt-3 divide-y divide-line border-y border-line">
            <div className="flex items-baseline justify-between gap-4 py-3">
              <dt>Usual days</dt>
              <dd className="font-medium">{base == null ? "On request" : money(base)} a night</dd>
            </div>
            {mine.map((r) => {
              const w = nextWindow(r, room.id, today);
              const price = rulePrice(r, base);
              return (
                <div key={r.id} className="flex items-baseline justify-between gap-4 py-3">
                  <dt>
                    {r.name}
                    <span className="block text-sm text-slate">
                      {ruleWhen(r)}
                      {w && r.kind === "hijri" && `, next ${fmtDate(w.from)}${w.to !== w.from ? ` to ${fmtDate(w.to)}` : ""}`}
                    </span>
                  </dt>
                  <dd className="shrink-0 font-medium">{price == null ? "On request" : `${money(price)} a night`}</dd>
                </div>
              );
            })}
          </dl>
          <p className="mt-3 text-sm text-slate">Prices are per room per night. We confirm the final amount with you on WhatsApp.</p>
        </div>
      )}
    </section>
  );
}
