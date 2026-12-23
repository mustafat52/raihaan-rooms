"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { MessageCircle } from "lucide-react";
import { useBooking } from "@/lib/booking-context";
import type { Room } from "@/lib/rooms";
import type { RateRule } from "@/lib/types";
import type { Busy } from "@/lib/public-data";
import { roomBusy } from "@/lib/public-pricing";
import { DAY_USE, priceWindow, stayWindow } from "@/lib/stay";
import StayTypeSwitch from "./StayTypeSwitch";
import { money } from "@/lib/time";
import { hijriLabel, nightsBetween, todayISO } from "@/lib/hijri";
import { buildMessage, whatsappUrl } from "@/lib/whatsapp";

type Errors = Partial<Record<"name" | "phone" | "dates" | "rooms", string>>;

const inputCls = "w-full rounded-xl border border-line bg-white px-4 py-3 text-base placeholder:text-slate/50";

export default function BookForm({ rooms: ROOMS, rules, busy, dayPct }: { rooms: Room[]; rules: RateRule[]; busy: Busy[]; dayPct: number }) {
  const b = useBooking();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [its, setIts] = useState("");
  const [city, setCity] = useState("");
  const { arrival, departure } = b;
  const [notes, setNotes] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [sentUrl, setSentUrl] = useState<string | null>(null);

  const rooms = useMemo(() => ROOMS.filter((r) => b.selected.includes(r.id)), [ROOMS, b.selected]);
  const takenIds = useMemo(
    () => new Set(ROOMS.filter((r) => roomBusy(busy, r.id, b.checkIn, b.checkOut, b.arrival, b.departure)).map((r) => r.id)),
    [ROOMS, busy, b.checkIn, b.checkOut, b.arrival, b.departure],
  );
  const win = stayWindow(b.checkIn, b.checkOut, b.arrival, b.departure);
  const w = win && win.ok ? win.w : null;
  const day = w?.kind === "day";
  const estimates = useMemo(() => {
    const per = rooms.map((r) => ({ room: r, total: w ? priceWindow(r.id, r.rate, rules, w, dayPct).total : null }));
    const known = per.length > 0 && per.every((p) => p.total != null);
    return { per, total: known ? per.reduce((s, p) => s + (p.total ?? 0), 0) : null };
  }, [rooms, rules, w, dayPct]);
  const nights = w && !day ? nightsBetween(b.checkIn, b.checkOut) : 0;
  const stayLabel = day ? "this day use" : `${nights} night${nights === 1 ? "" : "s"}`;
  const today = todayISO();

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const digits = phone.replace(/\D/g, "");
    const next: Errors = {};
    if (name.trim().length < 2) next.name = "Enter your full name.";
    if (digits.length < 10) next.phone = "Enter a WhatsApp number with at least 10 digits.";
    if (!b.checkIn) next.dates = b.dayUse ? "Choose the date." : "Choose a check-in date and a later check-out date.";
    else if (!win) next.dates = "Choose a check-in date and a later check-out date.";
    else if (!win.ok) next.dates = win.reason;
    if (rooms.length === 0) next.rooms = "Choose at least one room.";
    else if (rooms.some((r) => takenIds.has(r.id))) next.rooms = "A room you chose is booked for these dates. Remove it or change your dates.";
    setErrors(next);
    if (Object.keys(next).length) return;

    const url = whatsappUrl(
      buildMessage({
        name: name.trim(),
        phone: phone.trim(),
        its: its.trim(),
        city: city.trim(),
        checkIn: b.checkIn,
        checkOut: b.checkOut,
        arrival: day && w ? w.start.slice(11) : arrival,
        departure: day && w ? w.end.slice(11) : departure,
        dayUse: day,
        budget: Number(b.budget) > 0 ? Number(b.budget) : 0,
        budgetMode: b.budgetMode,
        adults: b.adults,
        children: b.children,
        rooms,
        estimates: estimates.per.map((p) => ({ roomId: p.room.id, total: p.total })),
        total: estimates.total,
        notes: notes.trim(),
      }),
    );
    // Also save the request for the owner's admin app. Not awaited, so WhatsApp still opens
    // straight away (browsers block pop-ups opened after a wait) and a failure changes nothing.
    fetch("/api/requests", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      keepalive: true,
      body: JSON.stringify({
        name: name.trim(),
        phone: phone.trim(),
        its: its.trim(),
        city: city.trim(),
        checkIn: b.checkIn,
        checkOut: b.checkOut,
        arrival: day && w ? w.start.slice(11) : arrival,
        departure: day && w ? w.end.slice(11) : departure,
        budget: Number(b.budget) > 0 ? Number(b.budget) : 0,
        budgetMode: b.budgetMode,
        adults: b.adults,
        children: b.children,
        roomIds: rooms.map((r) => r.id),
        notes: notes.trim(),
      }),
    }).catch(() => {});
    setSentUrl(url);
    window.open(url, "_blank", "noopener");
  }

  if (sentUrl) {
    return (
      <div className="mx-auto max-w-2xl px-5 py-20 text-center">
        <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-palm text-white">
          <MessageCircle aria-hidden />
        </div>
        <h2 className="mt-6 text-4xl">Your request is ready in WhatsApp</h2>
        <p className="mx-auto mt-4 max-w-md text-lg text-slate">
          Press send in WhatsApp to share it with us. We will reply on the same number to confirm your
          room. A room is only held once we confirm.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <a
            href={sentUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-12 rounded-full bg-ink px-7 py-3.5 font-medium text-white hover:bg-navy-2"
          >
            Open WhatsApp again
          </a>
          <button
            onClick={() => setSentUrl(null)}
            className="min-h-12 rounded-full px-7 py-3.5 font-medium underline underline-offset-4"
          >
            Edit request
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto grid max-w-6xl gap-12 px-5 py-14 lg:grid-cols-[minmax(0,1fr)_1.15fr]">
      <section aria-labelledby="rooms-h">
        <h2 id="rooms-h" className="text-3xl">1. Choose your rooms</h2>
        <p className="mt-2 text-slate">Select one or several. Tap a name to see the room first.</p>
        <ul className="mt-5 divide-y divide-line border-y border-line">
          {ROOMS.map((r) => {
            const on = b.selected.includes(r.id);
            const taken = takenIds.has(r.id);
            const est = w ? priceWindow(r.id, r.rate, rules, w, dayPct).total : null;
            return (
              <li key={r.id} className={`flex items-center gap-4 py-3.5 ${taken && !on ? "opacity-60" : ""}`}>
                <input
                  id={`room-${r.id}`}
                  type="checkbox"
                  checked={on}
                  disabled={taken && !on}
                  onChange={() => b.toggleRoom(r.id)}
                  className="h-5 w-5 accent-[var(--color-palm)]"
                />
                <label htmlFor={`room-${r.id}`} className="flex-1 cursor-pointer">
                  <span className="block font-medium">{r.name}</span>
                  <span className="text-sm text-slate">
                    {r.typeLabel}, sleeps {r.sleeps}
                  </span>
                  <span className={`block text-sm ${taken ? "text-rust" : "text-gold"}`}>
                    {taken ? "Booked for these dates" : est != null ? `${money(est)} {day ? "for the day" : "for your stay"}` : r.rate != null ? `${money(r.rate)} a night` : "Rate on request"}
                  </span>
                </label>
                <Link href={`/rooms/${r.id}`} className="text-sm text-slate underline underline-offset-4 hover:text-ink">
                  View
                </Link>
              </li>
            );
          })}
        </ul>
        {errors.rooms && <p role="alert" className="mt-3 text-sm text-rust">{errors.rooms}</p>}
        {rooms.length > 0 && w && (
          <div className="mt-6 rounded-2xl bg-ink p-5 text-white">
            <p className="text-sm text-white/70">Estimated total for {stayLabel}</p>
            <p className="font-display text-4xl text-brass">{estimates.total == null ? "Rate on request" : money(estimates.total)}</p>
            <p className="mt-1 text-sm text-white/70">We confirm the final amount with you on WhatsApp.</p>
          </div>
        )}
      </section>

      <form onSubmit={submit} noValidate aria-labelledby="details-h">
        <h2 id="details-h" className="text-3xl">2. Your details</h2>
        <div className="mt-5 grid grid-cols-2 gap-x-3 gap-y-5 sm:gap-x-5">
          <label className="col-span-2 block">
            <span className="mb-1.5 block text-sm font-medium">Full name</span>
            <input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" aria-invalid={!!errors.name} />
            {errors.name && <span className="mt-1 block text-sm text-rust">{errors.name}</span>}
          </label>

          <label className="col-span-2 block sm:col-span-1">
            <span className="mb-1.5 block text-sm font-medium">WhatsApp number</span>
            <input className={inputCls} value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" autoComplete="tel" placeholder="+91 98765 43210" aria-invalid={!!errors.phone} />
            {errors.phone && <span className="mt-1 block text-sm text-rust">{errors.phone}</span>}
          </label>

          <label className="block">
            <span className="mb-1.5 block text-sm font-medium">
              ITS number <span className="font-normal text-slate">(optional)</span>
            </span>
            <input className={inputCls} value={its} onChange={(e) => setIts(e.target.value)} inputMode="numeric" />
          </label>

          <label className="block sm:col-span-2">
            <span className="mb-1.5 block text-sm font-medium">
              Coming from <span className="font-normal text-slate">(city)</span>
            </span>
            <input className={inputCls} value={city} onChange={(e) => setCity(e.target.value)} autoComplete="address-level2" />
          </label>

          <div className="col-span-2">
            <StayTypeSwitch />
          </div>

          <label className={`block ${b.dayUse ? "col-span-2" : ""}`}>
            <span className="mb-1.5 block text-sm font-medium">{b.dayUse ? "Date" : "Check-in"}</span>
            <input
              type="date"
              min={today}
              className={inputCls}
              value={b.checkIn}
              onChange={(e) => b.setCheckIn(e.target.value)}
            />
            <span className="mt-1 block h-4 text-xs text-gold">{hijriLabel(b.checkIn)}</span>
          </label>

          {!b.dayUse && (
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium">Check-out</span>
            <input type="date" min={b.checkIn || today} className={inputCls} value={b.checkOut} onChange={(e) => b.setCheckOut(e.target.value)} />
            <span className="mt-1 block h-4 text-xs text-gold">
              {hijriLabel(b.checkOut)}
              {nights > 0 && ` · ${nights} night${nights === 1 ? "" : "s"}`}
            </span>
          </label>
          )}
          {errors.dates && <p className="col-span-2 -mt-3 text-sm text-rust">{errors.dates}</p>}

          <label className="block">
            <span className="mb-1.5 block text-sm font-medium">Adults</span>
            <select className={inputCls} value={b.adults} onChange={(e) => b.setAdults(Number(e.target.value))}>
              {Array.from({ length: 12 }, (_, i) => i + 1).map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="mb-1.5 block text-sm font-medium">Children</span>
            <select className={inputCls} value={b.children} onChange={(e) => b.setChildren(Number(e.target.value))}>
              {Array.from({ length: 9 }, (_, i) => i).map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="mb-1.5 block text-sm font-medium">
              Arrival time {!b.dayUse && <span className="font-normal text-slate">(optional)</span>}
            </span>
            <input type="time" className={inputCls} value={b.dayUse ? arrival || DAY_USE.defaultStart : arrival} onChange={(e) => b.setArrival(e.target.value)} />
          </label>

          <label className="block">
            <span className="mb-1.5 block text-sm font-medium">
              {b.dayUse ? "Leave by" : "Check-out time"} {!b.dayUse && <span className="font-normal text-slate">(optional)</span>}
            </span>
            <input type="time" className={inputCls} value={b.dayUse ? departure || DAY_USE.defaultEnd : departure} onChange={(e) => b.setDeparture(e.target.value)} />
          </label>

          <label className="col-span-2 block">
            <span className="mb-1.5 block text-sm font-medium">
              Anything we should know <span className="font-normal text-slate">(optional)</span>
            </span>
            <textarea rows={3} className={inputCls} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Elderly guests, ground floor preferred, extra bedding..." />
          </label>
        </div>

        <button
          type="submit"
          className="mt-7 flex min-h-14 w-full items-center justify-center gap-2.5 rounded-full bg-ink px-7 font-medium text-white transition-colors hover:bg-navy-2"
        >
          <MessageCircle size={20} aria-hidden /> Send request on WhatsApp
        </button>
        <p className="mt-3 text-center text-sm text-slate">
          Sending a request does not hold the room. We confirm with you on WhatsApp first.
        </p>
      </form>
    </div>
  );
}
