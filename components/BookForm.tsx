"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { MessageCircle } from "lucide-react";
import { useBooking } from "@/lib/booking-context";
import type { Room } from "@/lib/rooms";
import type { RateRule } from "@/lib/types";
import type { Busy } from "@/lib/public-data";
import { isTime, roomAvailability } from "@/lib/public-pricing";
import { stayQuote } from "@/lib/public-pricing";
import { money } from "@/lib/time";
import DateField from "./DateField";
import { hijriLabel, nightsBetween, todayISO } from "@/lib/hijri";
import { buildMessage, whatsappUrl } from "@/lib/whatsapp";

type Errors = Partial<Record<"name" | "phone" | "dates" | "times" | "rooms", string>>;

const inputCls = "w-full rounded-2xl border border-line bg-white/90 px-4 py-3.5 text-base shadow-[inset_0_1px_3px_rgb(10_23_41/0.05)] transition placeholder:text-slate/50 hover:border-gold/50 focus:border-gold focus:outline-none focus:ring-4 focus:ring-brass/20";

export default function BookForm({ rooms: ROOMS, rules, busy }: { rooms: Room[]; rules: RateRule[]; busy: Busy[] }) {
  const b = useBooking();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [its, setIts] = useState("");
  const [city, setCity] = useState("");
  const { arrival, departure } = b;
  // A few hours in the daytime, no overnight stay. No room is chosen; the owner allots one.
  const [daytime, setDaytime] = useState(false);
  const [dayDate, setDayDate] = useState("");
  const [from, setFrom] = useState("10:00");
  const [until, setUntil] = useState("16:00");
  const [notes, setNotes] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [sentUrl, setSentUrl] = useState<string | null>(null);

  const rooms = useMemo(() => ROOMS.filter((r) => b.selected.includes(r.id)), [ROOMS, b.selected]);
  const takenIds = useMemo(
    () => new Set(ROOMS.filter((r) => roomAvailability(busy, r.id, b.checkIn, b.checkOut, b.arrival, b.departure) === "busy").map((r) => r.id)),
    [ROOMS, busy, b.checkIn, b.checkOut, b.arrival, b.departure],
  );
  const estimates = useMemo(() => {
    const per = rooms.map((r) => ({ room: r, total: stayQuote(r.id, r.rate, rules, b.checkIn, b.checkOut)?.total ?? null }));
    const known = per.length > 0 && per.every((p) => p.total != null);
    return { per, total: known ? per.reduce((s, p) => s + (p.total ?? 0), 0) : null };
  }, [rooms, rules, b.checkIn, b.checkOut]);
  const nights = nightsBetween(b.checkIn, b.checkOut);
  const today = todayISO();

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const digits = phone.replace(/\D/g, "");
    const next: Errors = {};
    if (name.trim().length < 2) next.name = "Enter your full name.";
    if (digits.length < 10) next.phone = "Enter a WhatsApp number with at least 10 digits.";
    if (daytime) {
      if (!dayDate) next.dates = "Choose the date.";
      else if (until <= from) next.dates = "The end time must be after the start time.";
      else if ((Number(until.slice(0, 2)) * 60 + Number(until.slice(3)) - Number(from.slice(0, 2)) * 60 - Number(from.slice(3))) > 12 * 60) next.dates = "A daytime visit is up to 12 hours. For longer, choose an overnight stay.";
    } else {
      if (!b.checkIn || !b.checkOut || nights < 1) next.dates = "Choose a check-in date and a later check-out date.";
      if (!isTime(arrival) || !isTime(departure)) next.times = "Choose your arrival time and check-out time. They can be at any time — there is no fixed check-in or checkout time.";
      if (rooms.length === 0) next.rooms = "Choose at least one room.";
      else if (rooms.some((r) => takenIds.has(r.id))) next.rooms = "A room you chose is not available for these dates and times, including the 2-hour housekeeping gap between guests. Remove it or change your dates/times.";
    }
    setErrors(next);
    if (Object.keys(next).length) return;

    const url = whatsappUrl(
      buildMessage({
        name: name.trim(),
        phone: phone.trim(),
        its: its.trim(),
        city: city.trim(),
        checkIn: daytime ? dayDate : b.checkIn,
        checkOut: daytime ? dayDate : b.checkOut,
        arrival: daytime ? from : arrival,
        departure: daytime ? until : departure,
        daytime,
        adults: b.adults,
        children: b.children,
        rooms: daytime ? [] : rooms,
        estimates: daytime ? [] : estimates.per.map((p) => ({ roomId: p.room.id, total: p.total })),
        total: daytime ? null : estimates.total,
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
        checkIn: daytime ? dayDate : b.checkIn,
        checkOut: daytime ? dayDate : b.checkOut,
        arrival: daytime ? from : arrival,
        departure: daytime ? until : departure,
        daytime,
        adults: b.adults,
        children: b.children,
        roomIds: daytime ? [] : rooms.map((r) => r.id),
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
    <div className="mx-auto grid max-w-7xl gap-12 px-5 py-14 md:px-8 lg:grid-cols-[minmax(0,1fr)_1.15fr]">
      <section aria-labelledby="rooms-h" className="rounded-[2rem] border border-line/80 bg-gradient-to-b from-white to-[#fdfbf6] p-5 shadow-card md:p-7">
        {daytime ? (
          <>
            <h2 id="rooms-h" className="text-4xl">1. Daytime only</h2>
            <p className="mt-2 max-w-md text-slate">
              For a few hours in the day, with no overnight stay. You do not need to choose a room. Send your date and hours and we will allot a room and confirm with you on WhatsApp.
            </p>
            <p className="mt-4 max-w-md rounded-2xl bg-sand px-4 py-3 text-sm text-slate">The charge for daytime use is agreed with you when we confirm.</p>
          </>
        ) : (
          <>
        <h2 id="rooms-h" className="text-4xl">1. Choose your rooms</h2>
        <p className="mt-2 text-slate">Select one or several. Tap a name to see the room first.{(!isTime(arrival) || !isTime(departure)) && " Add your arrival and check-out times in step 2 to check exact availability."}</p>
        <ul className="mt-5 divide-y divide-line border-y border-line">
          {ROOMS.map((r) => {
            const on = b.selected.includes(r.id);
            const taken = takenIds.has(r.id);
            const est = stayQuote(r.id, r.rate, rules, b.checkIn, b.checkOut)?.total ?? null;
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
                    {taken ? "Unavailable for these dates/times" : est != null ? `${money(est)} for your stay` : r.rate != null ? `${money(r.rate)} a night` : "Rate on request"}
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
        {rooms.length > 0 && nights > 0 && (
          <div className="navy-panel mt-6 rounded-[1.75rem] p-6 text-white shadow-raised">
            <p className="text-sm text-white/70">Estimated total for {nights} night{nights === 1 ? "" : "s"}</p>
            <p className="font-display text-4xl text-brass">{estimates.total == null ? "Rate on request" : money(estimates.total)}</p>
            <p className="mt-1 text-sm text-white/70">We confirm the final amount with you on WhatsApp.</p>
          </div>
        )}
          </>
        )}
      </section>

      <form onSubmit={submit} noValidate aria-labelledby="details-h" className="rounded-[2rem] border border-line/80 bg-gradient-to-b from-white to-[#fdfbf6] p-5 shadow-card md:p-7">
        <h2 id="details-h" className="text-4xl">2. Your details</h2>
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

          <div role="group" aria-label="Type of stay" className="col-span-2 flex gap-1 rounded-full bg-sand p-1">
            {([[false, "Overnight stay"], [true, "Daytime only"]] as const).map(([v, text]) => (
              <button
                key={text}
                type="button"
                aria-pressed={daytime === v}
                onClick={() => { setDaytime(v); setErrors({}); }}
                className={`min-h-11 flex-1 rounded-full px-3 text-sm font-medium transition-colors ${daytime === v ? "bg-ink text-white" : "text-slate hover:bg-white/70"}`}
              >
                {text}
              </button>
            ))}
          </div>

          {daytime ? (
            <>
              <label className="col-span-2 block">
                <span className="mb-1.5 block text-sm font-medium">Date</span>
                <DateField label="Date" value={dayDate} min={today} onChange={setDayDate} className={inputCls} />
                <span className="mt-1 block h-4 text-xs text-gold">{hijriLabel(dayDate)}</span>
              </label>
              <label className="block">
                <span className="mb-1.5 block text-sm font-medium">From</span>
                <input type="time" className={inputCls} value={from} onChange={(e) => setFrom(e.target.value)} />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-sm font-medium">Until</span>
                <input type="time" className={inputCls} value={until} onChange={(e) => setUntil(e.target.value)} />
              </label>
              {errors.dates && <p className="col-span-2 -mt-3 text-sm text-rust">{errors.dates}</p>}
            </>
          ) : (
            <>
              <label className="block">
                <span className="mb-1.5 block text-sm font-medium">Check-in</span>
                <DateField label="Check-in" value={b.checkIn} min={today} onChange={b.setCheckIn} className={inputCls} />
                <span className="mt-1 block h-4 text-xs text-gold">{hijriLabel(b.checkIn)}</span>
              </label>
              <label className="block">
                <span className="mb-1.5 block text-sm font-medium">Check-out</span>
                <DateField label="Check-out" value={b.checkOut} min={b.checkIn || today} rangeFrom={b.checkIn} onChange={b.setCheckOut} className={inputCls} />
                <span className="mt-1 block h-4 text-xs text-gold">
                  {hijriLabel(b.checkOut)}
                  {nights > 0 && ` · ${nights} night${nights === 1 ? "" : "s"}`}
                </span>
              </label>
              {errors.dates && <p className="col-span-2 -mt-3 text-sm text-rust">{errors.dates}</p>}
            </>
          )}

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

          {!daytime && (
            <>
              <label className="block">
                <span className="mb-1.5 block text-sm font-medium">
                  Arrival time <span className="font-normal text-slate">(any time)</span>
                </span>
                <input type="time" required aria-invalid={!!errors.times} className={inputCls} value={arrival} onChange={(e) => b.setArrival(e.target.value)} />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-sm font-medium">
                  Check-out time <span className="font-normal text-slate">(any time)</span>
                </span>
                <input type="time" required aria-invalid={!!errors.times} className={inputCls} value={departure} onChange={(e) => b.setDeparture(e.target.value)} />
              </label>
            </>
          )}

          {!daytime && errors.times && <p role="alert" className="col-span-2 -mt-3 text-sm text-rust">{errors.times}</p>}

          <label className="col-span-2 block">
            <span className="mb-1.5 block text-sm font-medium">
              Anything we should know <span className="font-normal text-slate">(optional)</span>
            </span>
            <textarea rows={3} className={inputCls} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Elderly guests, ground floor preferred, extra bedding..." />
          </label>
        </div>

        <button
          type="submit"
          className="pressable mt-7 flex min-h-14 w-full items-center justify-center gap-2.5 rounded-full bg-ink px-7 font-semibold text-white shadow-raised hover:bg-navy-2"
        >
          <MessageCircle size={20} aria-hidden /> Send request on WhatsApp
        </button>
        <p className="mt-3 text-center text-sm text-slate">
          Check in and out at any time — just tell us your exact arrival and departure times above. We keep a 2-hour housekeeping gap between guests on the same room. Sending a request does not hold the room; we confirm with you on WhatsApp first.
        </p>
      </form>
    </div>
  );
}
