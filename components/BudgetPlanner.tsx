"use client";

import Link from "next/link";
import { useMemo } from "react";
import { Check, Plus, Users } from "lucide-react";
import { useBooking } from "@/lib/booking-context";
import { hijriLabel, todayISO } from "@/lib/hijri";
import { nearbyDates, planBudget, type Option } from "@/lib/budget";
import type { Busy } from "@/lib/public-data";
import type { Room } from "@/lib/rooms";
import { DAY_USE, stayWindow } from "@/lib/stay";
import type { RateRule } from "@/lib/types";
import { fmtDate, fmtTime, money } from "@/lib/time";
import Cover from "./Cover";
import StayTypeSwitch from "./StayTypeSwitch";

const input = "w-full rounded-xl border border-line bg-white px-3 text-base text-ink min-h-12";
const lbl = "mb-1.5 block text-sm font-medium";

export default function BudgetPlanner({ rooms, rules, busy, dayPct }: { rooms: Room[]; rules: RateRule[]; busy: Busy[]; dayPct: number }) {
  const b = useBooking();
  const today = todayISO();
  const guests = b.adults + b.children;
  const budget = Math.round(Number(b.budget));
  const win = stayWindow(b.checkIn, b.checkOut, b.arrival, b.departure);
  const w = win && win.ok ? win.w : null;
  const inputs = useMemo(
    () => (w && budget > 0 ? { rooms, rules, busy, dayPct, w, guests, budget, mode: b.budgetMode } : null),
    [rooms, rules, busy, dayPct, w, guests, budget, b.budgetMode],
  );
  const plan = useMemo(() => (inputs ? planBudget(inputs) : null), [inputs]);
  const tips = useMemo(
    () => (inputs && plan && plan.fits.length === 0 ? nearbyDates(inputs, b.checkIn, b.checkOut, b.arrival, b.departure) : []),
    [inputs, plan, b.checkIn, b.checkOut, b.arrival, b.departure],
  );

  const when = w
    ? w.kind === "day"
      ? `${fmtDate(b.checkIn, "day")}, ${fmtTime(w.start.slice(11))} to ${fmtTime(w.end.slice(11))}`
      : `${fmtDate(b.checkIn, "day")} to ${fmtDate(b.checkOut, "day")}, ${w.nights} night${w.nights === 1 ? "" : "s"}`
    : "";

  function add(o: Option) {
    const ids = o.rooms.map((r) => r.id);
    const all = ids.every((id) => b.selected.includes(id));
    ids.forEach((id) => {
      if (all === b.selected.includes(id)) b.toggleRoom(id);
    });
  }

  return (
    <section aria-labelledby="plan-h" className="mb-12 rounded-3xl border border-line bg-white p-5 md:p-7">
      <h2 id="plan-h" className="text-3xl">Plan by budget</h2>
      <p className="mt-1 max-w-xl text-slate">Tell us the dates and what you would like to spend. We show the rooms that are free and fit.</p>

      <StayTypeSwitch className="mt-5 max-w-xs" />

      <div className="mt-5 grid grid-cols-2 gap-x-3 gap-y-4 md:grid-cols-4 md:gap-x-5">
        <label className={`block ${b.dayUse ? "col-span-2 md:col-span-2" : ""}`}>
          <span className={lbl}>{b.dayUse ? "Date" : "Check-in"}</span>
          <input type="date" min={today} value={b.checkIn} onChange={(e) => b.setCheckIn(e.target.value)} className={input} />
          <span className="mt-1 block h-4 text-xs text-gold">{hijriLabel(b.checkIn)}</span>
        </label>
        {!b.dayUse && (
          <label className="block">
            <span className={lbl}>Check-out</span>
            <input type="date" min={b.checkIn || today} value={b.checkOut} onChange={(e) => b.setCheckOut(e.target.value)} className={input} />
            <span className="mt-1 block h-4 text-xs text-gold">{hijriLabel(b.checkOut)}</span>
          </label>
        )}
        {b.dayUse && (
          <>
            <label className="block">
              <span className={lbl}>From</span>
              <input type="time" value={b.arrival || DAY_USE.defaultStart} onChange={(e) => b.setArrival(e.target.value)} className={input} />
            </label>
            <label className="block">
              <span className={lbl}>Until</span>
              <input type="time" value={b.departure || DAY_USE.defaultEnd} onChange={(e) => b.setDeparture(e.target.value)} className={input} />
            </label>
          </>
        )}
        <label className="block">
          <span className={lbl}>Adults</span>
          <select value={b.adults} onChange={(e) => b.setAdults(Number(e.target.value))} className={input}>
            {Array.from({ length: 12 }, (_, i) => i + 1).map((n) => <option key={n}>{n}</option>)}
          </select>
        </label>
        <label className="block">
          <span className={lbl}>Children</span>
          <select value={b.children} onChange={(e) => b.setChildren(Number(e.target.value))} className={input}>
            {Array.from({ length: 9 }, (_, i) => i).map((n) => <option key={n}>{n}</option>)}
          </select>
        </label>
        <label className="col-span-2 block">
          <span className={lbl}>Your budget</span>
          <span className="flex items-center gap-2">
            <span className="text-slate" aria-hidden>₹</span>
            <input type="number" inputMode="numeric" min={0} step={100} placeholder="5000" value={b.budget} onChange={(e) => b.setBudget(e.target.value)} className={input} />
          </span>
        </label>
        <div className="col-span-2">
          <span className={lbl}>This budget is</span>
          <div role="group" aria-label="Budget applies to" className="flex gap-1 rounded-full bg-sand p-1">
            {([["stay", b.dayUse ? "For the day" : "For the whole stay"], ["night", "Per night"]] as const).map(([k, text]) => (
              <button
                key={k}
                type="button"
                aria-pressed={b.budgetMode === k}
                onClick={() => b.setBudgetMode(k)}
                className={`min-h-10 flex-1 rounded-full px-3 text-sm font-medium transition-colors ${b.budgetMode === k ? "bg-ink text-white" : "text-slate hover:bg-white/70"}`}
              >
                {text}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div role="status" aria-live="polite" className="mt-6">
        {win && !win.ok && <p className="rounded-xl bg-rust-soft px-4 py-3 text-sm text-rust">{win.reason}</p>}
        {!win && <p className="text-sm text-slate">Choose your {b.dayUse ? "date" : "dates"} and a budget to see rooms.</p>}
        {win?.ok && !(budget > 0) && <p className="text-sm text-slate">Enter a budget to see rooms for {when}.</p>}

        {plan && w && (
          <div>
            <p className="text-sm text-slate">
              {when}, {guests} guest{guests === 1 ? "" : "s"}, budget {money(budget)} {b.budgetMode === "night" ? "a night" : b.dayUse ? "for the day" : "for the stay"}
            </p>

            {plan.freeCount === 0 && <p className="mt-3 rounded-xl bg-sand px-4 py-3">No room is free for these dates.</p>}

            {plan.fits.length > 0 && (
              <>
                <h3 className="mt-4 text-xl">Within your budget</h3>
                <ul className="mt-1 divide-y divide-line">
                  {plan.fits.map((o) => <Row key={o.rooms.map((r) => r.id).join("+")} o={o} b={b} onAdd={add} night={w.kind === "night" && w.nights > 1} />)}
                </ul>
              </>
            )}

            {plan.fits.length === 0 && plan.freeCount > 0 && (
              <p className="mt-3 rounded-xl bg-sand px-4 py-3">
                {plan.over.length ? `Nothing is free within ${money(budget)} for these dates.` : `No free room sleeps ${guests} guests on its own or in a group of up to 3 rooms.`}
              </p>
            )}

            {tips.length > 0 && (
              <div className="mt-4 rounded-2xl bg-palm-soft px-4 py-3">
                <p className="font-medium">Different dates can fit your budget</p>
                <ul className="mt-2 space-y-2">
                  {tips.map((t) => (
                    <li key={t.checkIn} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                      <span>
                        {w.kind === "day" ? fmtDate(t.checkIn, "day") : `${fmtDate(t.checkIn, "day")} to ${fmtDate(t.checkOut, "day")}`}: {t.cheapest.rooms.map((r) => r.name).join(" + ")} for {money(t.cheapest.total)}
                      </span>
                      <button
                        type="button"
                        onClick={() => { b.setCheckIn(t.checkIn); if (w.kind === "night") b.setCheckOut(t.checkOut); }}
                        className="min-h-10 rounded-full bg-ink px-4 font-medium text-white hover:bg-navy-2"
                      >
                        Use these dates
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {plan.over.length > 0 && (
              <>
                <h3 className="mt-6 text-xl">A little above your budget</h3>
                <ul className="mt-1 divide-y divide-line">
                  {plan.over.map((o) => <Row key={o.rooms.map((r) => r.id).join("+")} o={o} b={b} onAdd={add} extra={o.extra} night={w.kind === "night" && w.nights > 1} />)}
                </ul>
              </>
            )}

            {plan.unpriced > 0 && (
              <p className="mt-4 text-sm text-slate">
                {plan.unpriced} free room{plan.unpriced === 1 ? " has" : "s have"} no price set yet, so {plan.unpriced === 1 ? "it is" : "they are"} not listed. Send a request and we will reply with the rate.
              </p>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

function Row({ o, b, onAdd, extra, night }: { o: Option; b: ReturnType<typeof useBooking>; onAdd: (o: Option) => void; extra?: number; night: boolean }) {
  const on = o.rooms.every((r) => b.selected.includes(r.id));
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-3 py-4">
      <div className="flex shrink-0 -space-x-3">
        {o.rooms.map((r) => <Cover key={r.id} room={r} className="aspect-[4/5] w-12 ring-2 ring-white" />)}
      </div>
      <div className="min-w-0 flex-1 basis-40">
        <p className="font-medium">
          {o.rooms.map((r, i) => (
            <span key={r.id}>
              {i > 0 && " + "}
              <Link href={`/rooms/${r.id}`} className="underline-offset-4 hover:underline">{r.name}</Link>
            </span>
          ))}
        </p>
        <p className="flex flex-wrap items-center gap-x-3 text-sm text-slate">
          <span>{o.rooms.map((r) => r.typeLabel).join(", ")}</span>
          <span className="flex items-center gap-1"><Users size={14} aria-hidden /> sleeps {o.sleeps}</span>
        </p>
      </div>
      <div className="text-right">
        <p className="font-display text-2xl leading-none">{money(o.total)}</p>
        <p className="mt-1 text-xs text-slate">{extra != null ? `${money(extra)} over` : night ? `${money(o.perNight)} a night` : "total"}</p>
      </div>
      <button
        type="button"
        onClick={() => onAdd(o)}
        aria-pressed={on}
        className={`flex min-h-11 w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-5 text-sm font-semibold transition-colors sm:w-auto ${on ? "bg-palm text-white" : "bg-ink text-white hover:bg-navy-2"}`}
      >
        {on ? <><Check size={16} aria-hidden /> In your request</> : <><Plus size={16} aria-hidden /> Add to request</>}
      </button>
    </li>
  );
}
