"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Plus, Users, WalletCards, X } from "lucide-react";
import { useBooking } from "@/lib/booking-context";
import { hijriLabel, nightsBetween, todayISO } from "@/lib/hijri";
import { nearbyDates, planBudget, type BudgetMode, type Option } from "@/lib/budget";
import type { Busy } from "@/lib/public-data";
import type { Room } from "@/lib/rooms";
import type { RateRule } from "@/lib/types";
import { fmtDate, money } from "@/lib/time";
import Cover from "./Cover";
import DateField from "./DateField";

type Data = { rooms: Room[]; rules: RateRule[]; busy: Busy[] };

const input = "min-h-12 w-full rounded-xl border border-line bg-white px-3 text-base text-ink";
const lbl = "mb-1.5 block text-sm font-medium";

/** A floating button. The planner opens only when it is tapped. */
export default function BudgetFab() {
  const b = useBooking();
  const [open, setOpen] = useState(false);
  const [data, setData] = useState<Data | null>(null);
  const [failed, setFailed] = useState(false);
  const [budget, setBudget] = useState("");
  const [mode, setMode] = useState<BudgetMode>("stay");
  const closeRef = useRef<HTMLButtonElement>(null);
  const openerRef = useRef<HTMLButtonElement>(null);

  // Load prices and availability the first time the planner opens, not with the page.
  useEffect(() => {
    if (!open || data) return;
    let live = true;
    setFailed(false);
    fetch("/api/plan-data", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d: Data) => live && setData(d))
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [open, data]);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    const key = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", key);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", key);
    };
  }, [open]);

  function close() {
    setOpen(false);
    openerRef.current?.focus();
  }

  const today = todayISO();
  const guests = b.adults + b.children;
  const amount = Math.round(Number(budget));
  const nights = nightsBetween(b.checkIn, b.checkOut);
  const ready = !!data && nights >= 1 && amount > 0;
  const inputs = useMemo(
    () => (ready && data ? { ...data, checkIn: b.checkIn, checkOut: b.checkOut, arrival: b.arrival, departure: b.departure, guests, budget: amount, mode } : null),
    [ready, data, b.checkIn, b.checkOut, b.arrival, b.departure, guests, amount, mode],
  );
  const plan = useMemo(() => (inputs ? planBudget(inputs) : null), [inputs]);
  const tips = useMemo(() => (inputs && plan && plan.fits.length === 0 ? nearbyDates(inputs) : []), [inputs, plan]);

  function add(o: Option) {
    const ids = o.rooms.map((r) => r.id);
    const all = ids.every((id) => b.selected.includes(id));
    ids.forEach((id) => {
      if (all === b.selected.includes(id)) b.toggleRoom(id);
    });
  }

  return (
    <>
      {!open && (
        <button
          ref={openerRef}
          type="button"
          onClick={() => setOpen(true)}
          aria-haspopup="dialog"
          className={`fixed right-4 z-40 flex min-h-12 items-center gap-2 rounded-full bg-brass px-4 text-[15px] font-semibold text-ink shadow-[0_14px_34px_-10px_rgb(11_22_40/0.6)] transition-colors hover:bg-[#e3b255] md:bottom-6 md:right-6 md:px-5 md:text-base ${
            b.selected.length > 0 ? "bottom-[calc(6rem+env(safe-area-inset-bottom))]" : "bottom-[max(1rem,env(safe-area-inset-bottom))]"
          }`}
        >
          <WalletCards size={20} aria-hidden />
          Plan by budget
        </button>
      )}

      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center md:items-center md:p-6">
          <button type="button" aria-label="Close budget planner" tabIndex={-1} onClick={close} className="absolute inset-0 bg-deep/60" />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="budget-h"
            className="relative flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-[1.5rem] bg-paper shadow-2xl md:max-h-[90dvh] md:rounded-3xl"
          >
            <div className="flex items-start justify-between gap-4 px-5 pb-3 pt-5 md:px-7 md:pt-6">
              <div>
                <h2 id="budget-h" className="text-[1.65rem] md:text-3xl">Plan by budget</h2>
                <p className="mt-1 text-sm text-slate">Enter your dates, times and budget. We show the rooms that fit.</p>
              </div>
              <button ref={closeRef} type="button" onClick={close} aria-label="Close" className="-mr-2 flex size-11 shrink-0 items-center justify-center rounded-full hover:bg-sand">
                <X size={22} aria-hidden />
              </button>
            </div>

            <div className="overflow-y-auto overscroll-contain px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] md:px-7 md:pb-6">
              <div className="grid grid-cols-2 gap-x-3 gap-y-4 pt-2">
                <div className="block">
                  <span className={lbl}>Check-in</span>
                  <DateField label="Check-in" value={b.checkIn} min={today} onChange={b.setCheckIn} className={input} />
                  <span className="mt-1 block h-4 text-xs text-gold">{hijriLabel(b.checkIn)}</span>
                </div>
                <div className="block">
                  <span className={lbl}>Check-out</span>
                  <DateField label="Check-out" value={b.checkOut} min={b.checkIn || today} rangeFrom={b.checkIn} onChange={b.setCheckOut} className={input} />
                  <span className="mt-1 block h-4 text-xs text-gold">{hijriLabel(b.checkOut)}</span>
                </div>
                <label className="block">
                  <span className={lbl}>Arrival time</span>
                  <input type="time" aria-label="Arrival time" value={b.arrival} onChange={(e) => b.setArrival(e.target.value)} className={input} />
                  <span className="mt-1 block h-4 text-xs text-gold">Any time</span>
                </label>
                <label className="block">
                  <span className={lbl}>Departure time</span>
                  <input type="time" aria-label="Departure time" value={b.departure} onChange={(e) => b.setDeparture(e.target.value)} className={input} />
                  <span className="mt-1 block h-4 text-xs text-gold">Any time</span>
                </label>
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
                    <input type="number" inputMode="numeric" min={0} step={100} placeholder="5000" value={budget} onChange={(e) => setBudget(e.target.value)} className={input} />
                  </span>
                </label>
                <div className="col-span-2">
                  <div role="group" aria-label="Budget applies to" className="flex gap-1 rounded-full bg-sand p-1">
                    {([["stay", "For the whole stay"], ["night", "Per night"]] as const).map(([k, text]) => (
                      <button
                        key={k}
                        type="button"
                        aria-pressed={mode === k}
                        onClick={() => setMode(k)}
                        className={`min-h-11 flex-1 rounded-full px-3 text-sm font-medium transition-colors ${mode === k ? "bg-ink text-white" : "text-slate hover:bg-white/70"}`}
                      >
                        {text}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div role="status" aria-live="polite" className="mt-6">
                {failed && <p className="rounded-xl bg-rust-soft px-4 py-3 text-sm text-rust">Could not load rooms. Check your connection and reopen this.</p>}
                {!failed && !data && <p className="text-sm text-slate">Loading rooms…</p>}
                {data && nights < 1 && <p className="text-sm text-slate">Choose a check-in date and a later check-out date.</p>}
                {data && nights >= 1 && !(amount > 0) && <p className="text-sm text-slate">Enter a budget to see rooms.</p>}

                {plan && (
                  <div>
                    <p className="text-sm text-slate">
                      {fmtDate(b.checkIn, "day")} to {fmtDate(b.checkOut, "day")}, {nights} night{nights === 1 ? "" : "s"}, {guests} guest{guests === 1 ? "" : "s"}{(!b.arrival || !b.departure) && " · add times for exact availability"}
                    </p>

                    {plan.freeCount === 0 && <p className="mt-3 rounded-xl bg-sand px-4 py-3">No room is free for these dates.</p>}

                    {plan.fits.length > 0 && (
                      <>
                        <h3 className="mt-4 text-xl">Within your budget</h3>
                        <ul className="divide-y divide-line">
                          {plan.fits.map((o) => <Row key={o.rooms.map((r) => r.id).join("+")} o={o} b={b} onAdd={add} nights={nights} />)}
                        </ul>
                      </>
                    )}

                    {plan.fits.length === 0 && plan.freeCount > 0 && (
                      <p className="mt-3 rounded-xl bg-sand px-4 py-3">
                        {plan.over.length
                          ? `Nothing free fits ${money(amount)} for these dates.`
                          : `No free room sleeps ${guests} guests alone or in a group of up to 3 rooms.`}
                      </p>
                    )}

                    {tips.length > 0 && (
                      <div className="mt-4 rounded-2xl bg-palm-soft px-4 py-3">
                        <p className="font-medium">Other dates can fit your budget</p>
                        <ul className="mt-2 space-y-2">
                          {tips.map((t) => (
                            <li key={t.checkIn} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                              <span>{fmtDate(t.checkIn, "day")} to {fmtDate(t.checkOut, "day")}: {t.cheapest.rooms.map((r) => r.name).join(" + ")}, {money(t.cheapest.total)}</span>
                              <button
                                type="button"
                                onClick={() => { b.setCheckIn(t.checkIn); b.setCheckOut(t.checkOut); }}
                                className="min-h-11 rounded-full bg-ink px-4 font-medium text-white hover:bg-navy-2"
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
                        <ul className="divide-y divide-line">
                          {plan.over.map((o) => <Row key={o.rooms.map((r) => r.id).join("+")} o={o} b={b} onAdd={add} nights={nights} extra={o.extra} />)}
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
            </div>

            {b.selected.length > 0 && (
              <div className="border-t border-line bg-paper p-4 md:px-7">
                <Link href="/book" onClick={() => setOpen(false)} className="flex min-h-12 items-center justify-center rounded-full bg-ink px-6 font-semibold text-white hover:bg-navy-2">
                  Send request for {b.selected.length} room{b.selected.length === 1 ? "" : "s"}
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}

function Row({ o, b, onAdd, extra, nights }: { o: Option; b: ReturnType<typeof useBooking>; onAdd: (o: Option) => void; extra?: number; nights: number }) {
  const on = o.rooms.every((r) => b.selected.includes(r.id));
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-3 py-4">
      <div className="flex shrink-0 -space-x-3">
        {o.rooms.map((r) => <Cover key={r.id} room={r} className="aspect-[4/5] w-12 ring-2 ring-paper" />)}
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
        <p className="mt-1 text-xs text-slate">{extra != null ? `${money(extra)} over` : nights > 1 ? `${money(o.perNight)} a night` : "total"}</p>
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
