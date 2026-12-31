"use client";

import { useMemo, useState } from "react";
import { CheckCircle2, Minus, Phone, Plus } from "lucide-react";
import {
  APPROX_TIMES,
  SIMPLE_NEEDS,
  validateEasyBooking,
  type EasyBookingErrors,
  type EasyBookingField,
} from "@/lib/easy-booking";

/**
 * Elderly-first simple booking request form.
 * Very large text, one question per block, big tap targets, plain words.
 * No rooms and no prices: the owner allots a room and calls the guest.
 */

const labelCls = "block text-[1.35rem] font-bold leading-snug text-[#1d2419]";
const helpCls = "mt-1 text-[1.05rem] leading-relaxed text-[#4c5546]";
const inputCls =
  "mt-2 min-h-[64px] w-full rounded-2xl border-2 border-[#8a947f] bg-white px-4 py-3 text-[1.3rem] text-[#1d2419] placeholder:text-[#8a947f] focus:border-[#2f5d33] focus:outline-none focus:ring-4 focus:ring-[#2f5d33]/25";
const errorCls = "mt-2 text-[1.15rem] font-semibold leading-snug text-[#9c2b1b]";

function prettyDay(iso: string): string {
  if (!iso) return "";
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-IN", {
    timeZone: "UTC",
    weekday: "long",
    day: "numeric",
    month: "long",
  });
}

function Stepper({
  id,
  label,
  help,
  value,
  min,
  max,
  onChange,
  error,
}: {
  id: string;
  label: string;
  help?: string;
  value: number;
  min: number;
  max: number;
  onChange: (v: number) => void;
  error?: string;
}) {
  return (
    <div>
      <p id={`${id}-label`} className={labelCls}>{label}</p>
      {help && <p className={helpCls}>{help}</p>}
      <div className="mt-3 flex items-center gap-3" role="group" aria-labelledby={`${id}-label`}>
        <button
          type="button"
          aria-label={`One less — ${label}`}
          disabled={value <= min}
          onClick={() => onChange(Math.max(min, value - 1))}
          className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl border-2 border-[#2f5d33] bg-white text-[#2f5d33] disabled:opacity-30"
        >
          <Minus size={32} aria-hidden />
        </button>
        <span id={id} className="min-w-16 text-center text-[2rem] font-bold tabular-nums" aria-live="polite">
          {value}
        </span>
        <button
          type="button"
          aria-label={`One more — ${label}`}
          disabled={value >= max}
          onClick={() => onChange(Math.min(max, value + 1))}
          className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl border-2 border-[#2f5d33] bg-[#2f5d33] text-white disabled:opacity-30"
        >
          <Plus size={32} aria-hidden />
        </button>
      </div>
      {error && <p className={errorCls} role="alert">{error}</p>}
    </div>
  );
}

function TimeChoices({
  id,
  value,
  onChange,
  error,
}: {
  id: string;
  value: string;
  onChange: (v: string) => void;
  error?: string;
}) {
  return (
    <div>
      <div className="mt-3 grid grid-cols-2 gap-3" role="group" aria-label="Time of day">
        {APPROX_TIMES.map((t) => {
          const on = value === t.key;
          return (
            <button
              key={t.key}
              type="button"
              id={`${id}-${t.key}`}
              aria-pressed={on}
              onClick={() => onChange(t.key)}
              className={`min-h-[76px] rounded-2xl border-2 px-3 py-3 text-left ${
                on
                  ? "border-[#2f5d33] bg-[#2f5d33] text-white"
                  : "border-[#8a947f] bg-white text-[#1d2419]"
              }`}
            >
              <span className="block text-[1.35rem] font-bold leading-tight">{t.label}</span>
              <span className={`block text-[1rem] leading-snug ${on ? "text-white/85" : "text-[#4c5546]"}`}>{t.hint}</span>
            </button>
          );
        })}
      </div>
      {error && <p className={errorCls} role="alert">{error}</p>}
    </div>
  );
}

export default function EasyBookingForm({
  today,
  ownerPhoneDisplay,
  ownerPhoneHref,
}: {
  today: string;
  ownerPhoneDisplay: string;
  ownerPhoneHref: string;
}) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [its, setIts] = useState("");
  const [arrivalDate, setArrivalDate] = useState("");
  const [arrivalTime, setArrivalTime] = useState("");
  const [leavingDate, setLeavingDate] = useState("");
  const [leavingTime, setLeavingTime] = useState("");
  const [adults, setAdults] = useState(1);
  const [children, setChildren] = useState(0);
  const [city, setCity] = useState("");
  const [needs, setNeeds] = useState<string[]>([]);
  const [notes, setNotes] = useState("");
  const [website, setWebsite] = useState("");
  const [errors, setErrors] = useState<EasyBookingErrors>({});
  const [sending, setSending] = useState(false);
  const [sentPhone, setSentPhone] = useState<string | null>(null);
  const [formError, setFormError] = useState("");

  const sameDay = Boolean(arrivalDate && leavingDate && arrivalDate === leavingDate);

  const summary = useMemo(() => {
    if (!arrivalDate || !leavingDate) return "";
    const arrival = APPROX_TIMES.find((t) => t.key === arrivalTime);
    const leaving = APPROX_TIMES.find((t) => t.key === leavingTime);
    const people = `${adults} adult${adults === 1 ? "" : "s"}${children ? ` and ${children} child${children === 1 ? "" : "ren"}` : ""}`;
    return sameDay
      ? `You are asking for a room on ${prettyDay(arrivalDate)}${arrival ? `, coming in the ${arrival.label.toLowerCase()}` : ""}${leaving ? `, leaving in the ${leaving.label.toLowerCase()}` : ""}, for ${people}.`
      : `You are asking for a room from ${prettyDay(arrivalDate)}${arrival ? `, coming in the ${arrival.label.toLowerCase()}` : ""}, to ${prettyDay(leavingDate)}, for ${people}.`;
  }, [arrivalDate, leavingDate, arrivalTime, leavingTime, adults, children, sameDay]);

  function focusField(field: EasyBookingField) {
    const ids: Record<string, string> = {
      name: "easy-name",
      phone: "easy-phone",
      its: "easy-its",
      arrivalDate: "easy-arrival-date",
      arrivalTime: "easy-arrival-time-morning",
      leavingDate: "easy-leaving-date",
      leavingTime: "easy-leaving-time-afternoon",
      adults: "easy-adults",
      children: "easy-children",
      city: "easy-city",
      notes: "easy-notes",
    };
    const el = document.getElementById(ids[field]);
    el?.scrollIntoView({ behavior: "smooth", block: "center" });
    if (el && "focus" in el) window.setTimeout(() => (el as HTMLElement).focus({ preventScroll: true }), 350);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (sending) return;
    setFormError("");
    const input = {
      name, phone, its, arrivalDate, arrivalTime, leavingDate,
      leavingTime: sameDay ? leavingTime : "",
      adults, children, city, needs, notes,
    };
    const found = validateEasyBooking(input, today);
    setErrors(found);
    const first = Object.keys(found)[0] as EasyBookingField | undefined;
    if (first) {
      focusField(first);
      return;
    }
    setSending(true);
    try {
      const res = await fetch("/api/easy-booking", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...input, website }),
      });
      const data = (await res.json().catch(() => null)) as
        | { ok: boolean; error?: string; errors?: EasyBookingErrors }
        | null;
      if (!res.ok || !data?.ok) {
        if (data?.errors) {
          setErrors(data.errors);
          const f = Object.keys(data.errors)[0] as EasyBookingField | undefined;
          if (f) focusField(f);
        }
        setFormError(data?.error ?? "Your request could not be sent. Please try again, or call the owner.");
        return;
      }
      setSentPhone(phone.trim());
      window.scrollTo({ top: 0 });
    } catch {
      setFormError("Your request could not be sent. Please check your internet and try again, or call the owner.");
    } finally {
      setSending(false);
    }
  }

  function reset() {
    setName(""); setPhone(""); setIts("");
    setArrivalDate(""); setArrivalTime("");
    setLeavingDate(""); setLeavingTime("");
    setAdults(1); setChildren(0);
    setCity(""); setNeeds([]); setNotes("");
    setErrors({}); setFormError(""); setSentPhone(null);
    window.scrollTo({ top: 0 });
  }

  if (sentPhone) {
    return (
      <div className="rounded-3xl border-2 border-[#2f5d33] bg-white px-5 py-8 text-center sm:px-8">
        <CheckCircle2 size={72} className="mx-auto text-[#2f5d33]" aria-hidden />
        <h2 className="mt-4 text-[2rem] font-bold leading-tight text-[#1d2419]">Your request is sent</h2>
        <p className="mx-auto mt-4 max-w-md text-[1.3rem] leading-relaxed text-[#1d2419]">
          The owner will call you on <b className="whitespace-nowrap">{sentPhone}</b> to confirm.
        </p>
        <p className="mx-auto mt-3 max-w-md text-[1.2rem] font-semibold leading-relaxed text-[#9c2b1b]">
          Your room is not booked yet. Please wait for the owner’s call.
        </p>
        <a
          href={ownerPhoneHref}
          className="mt-7 flex min-h-[68px] w-full items-center justify-center gap-3 rounded-2xl bg-[#2f5d33] px-4 text-[1.3rem] font-bold text-white"
        >
          <Phone size={28} aria-hidden /> Call the owner
        </a>
        <p className="mt-2 text-[1.1rem] text-[#4c5546]">{ownerPhoneDisplay}</p>
        <button
          type="button"
          onClick={reset}
          className="mt-6 min-h-[64px] w-full rounded-2xl border-2 border-[#8a947f] bg-white px-4 text-[1.25rem] font-bold text-[#1d2419]"
        >
          Send another request
        </button>
      </div>
    );
  }

  const block = "rounded-3xl border border-[#d8ddcf] bg-white px-5 py-6 sm:px-7";

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      {/* Honeypot: hidden from people, filled only by bots. */}
      <div aria-hidden className="absolute -left-[9999px] top-auto h-px w-px overflow-hidden">
        <label>
          Website
          <input
            type="text"
            tabIndex={-1}
            autoComplete="off"
            value={website}
            onChange={(e) => setWebsite(e.target.value)}
          />
        </label>
      </div>

      <section className={block}>
        <label className={labelCls} htmlFor="easy-name">Your full name</label>
        <input
          id="easy-name"
          className={inputCls}
          value={name}
          onChange={(e) => setName(e.target.value)}
          autoComplete="name"
          placeholder="Write your name"
          aria-invalid={Boolean(errors.name)}
        />
        {errors.name && <p className={errorCls} role="alert">{errors.name}</p>}
      </section>

      <section className={block}>
        <label className={labelCls} htmlFor="easy-phone">Your mobile number</label>
        <p className={helpCls}>The owner will call you on this number.</p>
        <input
          id="easy-phone"
          className={inputCls}
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          inputMode="tel"
          autoComplete="tel"
          placeholder="10-digit mobile number"
          aria-invalid={Boolean(errors.phone)}
        />
        {errors.phone && <p className={errorCls} role="alert">{errors.phone}</p>}
      </section>

      <section className={block}>
        <label className={labelCls} htmlFor="easy-its">Your ITS number (8 digits, on your ITS card)</label>
        <input
          id="easy-its"
          className={inputCls}
          value={its}
          onChange={(e) => setIts(e.target.value.replace(/[^\d\s]/g, ""))}
          inputMode="numeric"
          autoComplete="off"
          placeholder="8-digit ITS number"
          aria-invalid={Boolean(errors.its)}
        />
        {errors.its && <p className={errorCls} role="alert">{errors.its}</p>}
      </section>

      <section className={block}>
        <label className={labelCls} htmlFor="easy-arrival-date">Which day will you come?</label>
        <input
          id="easy-arrival-date"
          type="date"
          className={inputCls}
          value={arrivalDate}
          min={today}
          onChange={(e) => {
            setArrivalDate(e.target.value);
            if (e.target.value && leavingDate && leavingDate < e.target.value) setLeavingDate("");
          }}
          aria-invalid={Boolean(errors.arrivalDate)}
        />
        {arrivalDate && <p className="mt-2 text-[1.15rem] font-semibold text-[#2f5d33]">{prettyDay(arrivalDate)}</p>}
        {errors.arrivalDate && <p className={errorCls} role="alert">{errors.arrivalDate}</p>}

        <p className={`${labelCls} mt-7`}>What time will you come?</p>
        <p className={helpCls}>Tap one. It does not have to be exact — the owner will confirm on the call.</p>
        <TimeChoices id="easy-arrival-time" value={arrivalTime} onChange={setArrivalTime} error={errors.arrivalTime} />
      </section>

      <section className={block}>
        <label className={labelCls} htmlFor="easy-leaving-date">Which day will you leave?</label>
        <input
          id="easy-leaving-date"
          type="date"
          className={inputCls}
          value={leavingDate}
          min={arrivalDate || today}
          onChange={(e) => setLeavingDate(e.target.value)}
          aria-invalid={Boolean(errors.leavingDate)}
        />
        {leavingDate && <p className="mt-2 text-[1.15rem] font-semibold text-[#2f5d33]">{prettyDay(leavingDate)}</p>}
        {errors.leavingDate && <p className={errorCls} role="alert">{errors.leavingDate}</p>}

        {sameDay && (
          <>
            <p className={`${labelCls} mt-7`}>What time will you leave?</p>
            <p className={helpCls}>You are leaving the same day. Tap one — it does not have to be exact.</p>
            <TimeChoices id="easy-leaving-time" value={leavingTime} onChange={setLeavingTime} error={errors.leavingTime} />
          </>
        )}
      </section>

      <section className={`${block} space-y-8`}>
        <Stepper id="easy-adults" label="How many adults?" value={adults} min={1} max={20} onChange={setAdults} error={errors.adults} />
        <Stepper id="easy-children" label="How many children?" help="If no children, keep it at 0." value={children} min={0} max={20} onChange={setChildren} error={errors.children} />
      </section>

      <section className={block}>
        <p className={labelCls}>Do you need anything special?</p>
        <p className={helpCls}>Tap if needed. You can skip this.</p>
        <div className="mt-3 flex flex-wrap gap-3">
          {SIMPLE_NEEDS.map((need) => {
            const on = needs.includes(need);
            return (
              <button
                key={need}
                type="button"
                aria-pressed={on}
                onClick={() => setNeeds((n) => (on ? n.filter((x) => x !== need) : [...n, need]))}
                className={`min-h-[60px] rounded-full border-2 px-5 text-[1.2rem] font-bold ${
                  on ? "border-[#2f5d33] bg-[#2f5d33] text-white" : "border-[#8a947f] bg-white text-[#1d2419]"
                }`}
              >
                {need}
              </button>
            );
          })}
        </div>
      </section>

      <section className={`${block} space-y-7`}>
        <div>
          <label className={labelCls} htmlFor="easy-city">Which city are you coming from?</label>
          <p className={helpCls}>You can skip this.</p>
          <input
            id="easy-city"
            className={inputCls}
            value={city}
            onChange={(e) => setCity(e.target.value)}
            autoComplete="off"
            placeholder="City name"
            aria-invalid={Boolean(errors.city)}
          />
          {errors.city && <p className={errorCls} role="alert">{errors.city}</p>}
        </div>
        <div>
          <label className={labelCls} htmlFor="easy-notes">Anything the owner should know?</label>
          <p className={helpCls}>You can skip this.</p>
          <textarea
            id="easy-notes"
            className={`${inputCls} min-h-[110px]`}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Write here if you want"
            aria-invalid={Boolean(errors.notes)}
          />
          {errors.notes && <p className={errorCls} role="alert">{errors.notes}</p>}
        </div>
      </section>

      {summary && (
        <section className="rounded-3xl border-2 border-[#2f5d33]/40 bg-[#eef3e8] px-5 py-5 sm:px-7" aria-live="polite">
          <p className="text-[1.25rem] leading-relaxed text-[#1d2419]">{summary}</p>
          <p className="mt-2 text-[1.1rem] leading-relaxed text-[#4c5546]">
            The owner will choose a suitable room and call you to confirm. Nothing is booked until the owner calls.
          </p>
        </section>
      )}

      {formError && (
        <p className="rounded-2xl border-2 border-[#9c2b1b]/40 bg-[#fbeae6] px-5 py-4 text-[1.2rem] font-semibold leading-relaxed text-[#9c2b1b]" role="alert">
          {formError}
        </p>
      )}

      <button
        type="submit"
        disabled={sending}
        className="flex min-h-[76px] w-full items-center justify-center rounded-2xl bg-[#2f5d33] px-4 text-[1.5rem] font-bold text-white disabled:opacity-60"
      >
        {sending ? "Sending… please wait" : "Send my request"}
      </button>
      <p className="pb-2 text-center text-[1.1rem] leading-relaxed text-[#4c5546]">
        After sending, please wait for the owner’s call.
      </p>
    </form>
  );
}
