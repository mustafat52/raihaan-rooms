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
import { validateEnquiry, type EnquiryErrors } from "@/lib/enquiry-validation";

type Errors = EnquiryErrors;

/** Every field is required. Red asterisk, plain and consistent. */
const Req = () => <span aria-hidden className="text-rust"> *</span>;

const inputCls = "min-h-[52px] w-full rounded-xl border border-line bg-white px-4 py-3.5 text-base transition placeholder:text-slate/50 hover:border-gold/50 focus:border-gold focus:outline-none focus:ring-4 focus:ring-brass/20 md:rounded-2xl md:bg-white/90 md:shadow-[inset_0_1px_3px_rgb(10_23_41/0.05)]";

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
  // No prefilled hours: the guest must choose their exact daytime times.
  const [from, setFrom] = useState("");
  const [until, setUntil] = useState("");
  const [notes, setNotes] = useState("");
  const [website, setWebsite] = useState(""); // honeypot: real guests never see or fill this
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
    // Everything except notes is required before WhatsApp opens
    // or the enquiry is saved. Same checks run again on the server.
    const next = validateEnquiry({
      name,
      phone,
      its,
      city,
      daytime,
      checkIn: daytime ? dayDate : b.checkIn,
      checkOut: daytime ? dayDate : b.checkOut,
      arrival: daytime ? from : arrival,
      departure: daytime ? until : departure,
      adults: b.adults,
      children: b.children,
      roomCount: daytime ? 0 : rooms.length,
      roomUnavailable: !daytime && rooms.some((r) => takenIds.has(r.id)),
      notes,
    });
    setErrors(next);
    if (Object.keys(next).length) {
      const firstId = next.rooms
        ? `room-${ROOMS[0]?.id}`
        : next.name
          ? "enquiry-name"
          : next.phone
            ? "enquiry-phone"
            : next.its
              ? "enquiry-its"
              : next.city
                ? "enquiry-city"
                : next.dates
                  ? daytime
                    ? "enquiry-day-date"
                    : "enquiry-check-in"
                  : next.times
                    ? daytime
                      ? "enquiry-from"
                      : "enquiry-arrival"
                    : next.guests
                      ? "enquiry-adults"
                      : "enquiry-notes";
      requestAnimationFrame(() => {
        const el = document.getElementById(firstId);
        el?.scrollIntoView({ behavior: "smooth", block: "center" });
        el?.focus({ preventScroll: true });
      });
      return;
    }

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
        website,
      }),
    }).catch(() => {});
    setSentUrl(url);
    window.open(url, "_blank", "noopener");
  }

  if (sentUrl) {
    return (
      <div className="mx-auto max-w-2xl px-5 py-14 text-center md:py-20">
        <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-palm text-white">
          <MessageCircle aria-hidden />
        </div>
        <h2 className="mt-6 text-[2rem] leading-tight md:text-4xl">Your request is ready in WhatsApp</h2>
        <p className="mx-auto mt-4 max-w-md text-base leading-relaxed text-slate md:text-lg">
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
    <div className="mx-auto grid max-w-7xl gap-6 px-5 py-10 md:gap-12 md:px-8 md:py-14 lg:grid-cols-[minmax(0,1fr)_1.15fr]">
      <div aria-hidden className="absolute -left-[9999px] top-auto h-px w-px overflow-hidden"><label>Website<input tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} /></label></div>
      <section aria-labelledby="rooms-h" className="rounded-[1.5rem] border border-line/80 bg-[#fffdf7] p-5 shadow-card md:rounded-[2rem] md:bg-gradient-to-b md:from-white md:to-[#fdfbf6] md:p-7">
        {daytime ? (
          <>
            <h2 id="rooms-h" className="text-[2rem] md:text-4xl">1. Daytime only</h2>
            <p className="mt-2 max-w-md text-slate">
              For a few hours in the day, with no overnight stay. You do not need to choose a room. Send your date and hours and we will allot a room and confirm with you on WhatsApp.
            </p>
            <p className="mt-4 max-w-md rounded-2xl bg-sand px-4 py-3 text-sm text-slate">The charge for daytime use is agreed with you when we confirm.</p>
          </>
        ) : (
          <>
        <h2 id="rooms-h" className="text-[2rem] md:text-4xl">1. Choose your rooms<Req /></h2>
        <p className="mt-2 leading-relaxed text-slate">Select one or several. Tap a name to see the room first.{(!isTime(arrival) || !isTime(departure)) && " Add your arrival and check-out times in step 2 to check exact availability."}</p>
        <ul className="mt-5 divide-y divide-line border-y border-line">
          {ROOMS.map((r) => {
            const on = b.selected.includes(r.id);
            const taken = takenIds.has(r.id);
            const est = stayQuote(r.id, r.rate, rules, b.checkIn, b.checkOut)?.total ?? null;
            return (
              <li key={r.id} className={`flex items-center gap-3 py-3 md:gap-4 md:py-3.5 ${taken && !on ? "opacity-60" : ""}`}>
                <input
                  id={`room-${r.id}`}
                  type="checkbox"
                  checked={on}
                  disabled={taken && !on}
                  onChange={() => b.toggleRoom(r.id)}
                  className="h-6 w-6 shrink-0 accent-[var(--color-palm)]"
                />
                <label htmlFor={`room-${r.id}`} className="min-w-0 flex-1 cursor-pointer py-1">
                  <span className="block font-medium">{r.name}</span>
                  <span className="text-sm text-slate">
                    {r.typeLabel}, sleeps {r.sleeps}
                  </span>
                  <span className={`block text-sm ${taken ? "text-rust" : "text-gold"}`}>
                    {taken ? "Unavailable for these dates/times" : est != null ? `${money(est)} for your stay` : r.rate != null ? `${money(r.rate)} a night` : "Rate on request"}
                  </span>
                </label>
                <Link href={`/rooms/${r.id}`} className="flex min-h-11 shrink-0 items-center px-1 text-sm text-slate underline underline-offset-4 hover:text-ink">
                  View
                </Link>
              </li>
            );
          })}
        </ul>
        {errors.rooms && <p id="enquiry-rooms-error" role="alert" className="mt-3 text-sm text-rust">{errors.rooms}</p>}
        {rooms.length > 0 && nights > 0 && (
          <div className="navy-panel mt-6 rounded-[1.25rem] p-5 text-white shadow-card md:rounded-[1.75rem] md:p-6 md:shadow-raised">
            <p className="text-sm text-white/70">Estimated total for {nights} night{nights === 1 ? "" : "s"}</p>
            <p className="font-display text-[2rem] text-brass md:text-4xl">{estimates.total == null ? "Rate on request" : money(estimates.total)}</p>
            <p className="mt-1 text-sm text-white/70">We confirm the final amount with you on WhatsApp.</p>
          </div>
        )}
          </>
        )}
      </section>

      <form onSubmit={submit} noValidate aria-labelledby="details-h" className="rounded-[1.5rem] border border-line/80 bg-[#fffdf7] p-5 shadow-card md:rounded-[2rem] md:bg-gradient-to-b md:from-white md:to-[#fdfbf6] md:p-7">
        <h2 id="details-h" className="text-[2rem] md:text-4xl">2. Your details</h2>
        <p className="mt-2 text-sm text-slate">All fields are required, except notes.</p>
        <div className="mt-5 grid grid-cols-2 gap-x-3 gap-y-5 sm:gap-x-5">
          <label className="col-span-2 block">
            <span className="mb-1.5 block text-sm font-medium">Full name<Req /></span>
            <input id="enquiry-name" required className={inputCls} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" aria-invalid={!!errors.name} aria-describedby={errors.name ? "enquiry-name-error" : undefined} />
            {errors.name && <span id="enquiry-name-error" role="alert" className="mt-1 block text-sm text-rust">{errors.name}</span>}
          </label>

          <label className="col-span-2 block sm:col-span-1">
            <span className="mb-1.5 block text-sm font-medium">WhatsApp number<Req /></span>
            <input id="enquiry-phone" required className={inputCls} value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" autoComplete="tel" placeholder="+91 98765 43210" aria-invalid={!!errors.phone} aria-describedby={errors.phone ? "enquiry-phone-error" : undefined} />
            {errors.phone && <span id="enquiry-phone-error" role="alert" className="mt-1 block text-sm text-rust">{errors.phone}</span>}
          </label>

          <label className="col-span-2 block sm:col-span-1">
            <span className="mb-1.5 block text-sm font-medium">ITS number<Req /></span>
            <input id="enquiry-its" required className={inputCls} value={its} onChange={(e) => setIts(e.target.value)} inputMode="numeric" autoComplete="off" placeholder="8 digits" aria-invalid={!!errors.its} aria-describedby={errors.its ? "enquiry-its-error" : undefined} />
            {errors.its && <span id="enquiry-its-error" role="alert" className="mt-1 block text-sm text-rust">{errors.its}</span>}
          </label>

          <label className="col-span-2 block sm:col-span-1">
            <span className="mb-1.5 block text-sm font-medium">Coming from (city)<Req /></span>
            <input id="enquiry-city" required className={inputCls} value={city} onChange={(e) => setCity(e.target.value)} autoComplete="address-level2" aria-invalid={!!errors.city} aria-describedby={errors.city ? "enquiry-city-error" : undefined} />
            {errors.city && <span id="enquiry-city-error" role="alert" className="mt-1 block text-sm text-rust">{errors.city}</span>}
          </label>

          <div className="col-span-2">
            <span className="mb-1.5 block text-sm font-medium">Type of stay<Req /></span>
            <div role="group" aria-label="Type of stay" className="flex gap-1 rounded-full bg-sand p-1">
            {([[false, "Overnight stay"], [true, "Daytime only"]] as const).map(([v, text]) => (
              <button
                key={text}
                type="button"
                aria-pressed={daytime === v}
                onClick={() => { setDaytime(v); setErrors({}); }}
                className={`min-h-12 flex-1 rounded-full px-3 text-[15px] font-medium transition-colors md:min-h-11 md:text-sm ${daytime === v ? "bg-ink text-white" : "text-slate hover:bg-white/70"}`}
              >
                {text}
              </button>
            ))}
            </div>
          </div>

          {daytime ? (
            <>
              <label className="col-span-2 block">
                <span className="mb-1.5 block text-sm font-medium">Date<Req /></span>
                <DateField id="enquiry-day-date" ariaInvalid={!!errors.dates} describedBy={errors.dates ? "enquiry-dates-error" : undefined} label="Date" value={dayDate} min={today} onChange={setDayDate} className={inputCls} />
                <span className="mt-1 block h-4 text-xs text-gold">{hijriLabel(dayDate)}</span>
              </label>
              <label className="block">
                <span className="mb-1.5 block text-sm font-medium">From<Req /></span>
                <input id="enquiry-from" type="time" required aria-invalid={!!errors.times} aria-describedby={errors.times ? "enquiry-times-error" : undefined} className={inputCls} value={from} onChange={(e) => setFrom(e.target.value)} />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-sm font-medium">Until<Req /></span>
                <input id="enquiry-until" type="time" required aria-invalid={!!errors.times} aria-describedby={errors.times ? "enquiry-times-error" : undefined} className={inputCls} value={until} onChange={(e) => setUntil(e.target.value)} />
              </label>
              {errors.dates && <p id="enquiry-dates-error" role="alert" className="col-span-2 -mt-3 text-sm text-rust">{errors.dates}</p>}
              {errors.times && <p id="enquiry-times-error" role="alert" className="col-span-2 -mt-3 text-sm text-rust">{errors.times}</p>}
            </>
          ) : (
            <>
              <label className="block">
                <span className="mb-1.5 block text-sm font-medium">Check-in<Req /></span>
                <DateField id="enquiry-check-in" ariaInvalid={!!errors.dates} describedBy={errors.dates ? "enquiry-dates-error" : undefined} label="Check-in" value={b.checkIn} min={today} onChange={b.setCheckIn} className={inputCls} />
                <span className="mt-1 block h-4 text-xs text-gold">{hijriLabel(b.checkIn)}</span>
              </label>
              <label className="block">
                <span className="mb-1.5 block text-sm font-medium">Check-out<Req /></span>
                <DateField id="enquiry-check-out" ariaInvalid={!!errors.dates} describedBy={errors.dates ? "enquiry-dates-error" : undefined} label="Check-out" value={b.checkOut} min={b.checkIn || today} rangeFrom={b.checkIn} onChange={b.setCheckOut} className={inputCls} />
                <span className="mt-1 block h-4 text-xs text-gold">
                  {hijriLabel(b.checkOut)}
                  {nights > 0 && ` · ${nights} night${nights === 1 ? "" : "s"}`}
                </span>
              </label>
              {errors.dates && <p id="enquiry-dates-error" role="alert" className="col-span-2 -mt-3 text-sm text-rust">{errors.dates}</p>}
            </>
          )}

          <label className="block">
            <span className="mb-1.5 block text-sm font-medium">Adults<Req /></span>
            <select id="enquiry-adults" required aria-invalid={!!errors.guests} aria-describedby={errors.guests ? "enquiry-guests-error" : undefined} className={inputCls} value={b.adults} onChange={(e) => b.setAdults(Number(e.target.value))}>
              {Array.from({ length: 12 }, (_, i) => i + 1).map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="mb-1.5 block text-sm font-medium">Children<Req /></span>
            <select id="enquiry-children" required aria-invalid={!!errors.guests} aria-describedby={errors.guests ? "enquiry-guests-error" : undefined} className={inputCls} value={b.children} onChange={(e) => b.setChildren(Number(e.target.value))}>
              {Array.from({ length: 9 }, (_, i) => i).map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>

          {errors.guests && <p id="enquiry-guests-error" role="alert" className="col-span-2 -mt-3 text-sm text-rust">{errors.guests}</p>}

          {!daytime && (
            <>
              <label className="block">
                <span className="mb-1.5 block text-sm font-medium">
                  Arrival time (any time)<Req />
                </span>
                <input id="enquiry-arrival" type="time" required aria-invalid={!!errors.times} aria-describedby={errors.times ? "enquiry-times-error" : undefined} className={inputCls} value={arrival} onChange={(e) => b.setArrival(e.target.value)} />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-sm font-medium">
                  Check-out time (any time)<Req />
                </span>
                <input id="enquiry-departure" type="time" required aria-invalid={!!errors.times} aria-describedby={errors.times ? "enquiry-times-error" : undefined} className={inputCls} value={departure} onChange={(e) => b.setDeparture(e.target.value)} />
              </label>
            </>
          )}

          {!daytime && errors.times && <p id="enquiry-times-error" role="alert" className="col-span-2 -mt-3 text-sm text-rust">{errors.times}</p>}

          <label className="col-span-2 block">
            <span className="mb-1.5 block text-sm font-medium">
              Anything we should know <span className="font-normal text-slate">(optional)</span>
            </span>
            <textarea id="enquiry-notes" rows={3} className={inputCls} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Elderly guests, ground floor preferred, extra bedding..." />
          </label>
        </div>

        <button
          type="submit"
          className="pressable mt-7 flex min-h-[56px] w-full items-center justify-center gap-2.5 rounded-full bg-ink px-7 font-semibold text-white shadow-raised hover:bg-navy-2 md:min-h-14"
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
