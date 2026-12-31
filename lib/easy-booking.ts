/**
 * The elderly-first simple form (/easy-booking).
 *
 * One plain form, no room browsing and no prices: the guest says who they
 * are and when they are coming, and the owner allots a room and calls them.
 * The same validation runs in the browser (components/EasyBookingForm.tsx)
 * and again on the server (app/api/easy-booking/route.ts).
 *
 * Required: name, mobile number, ITS number (exactly 8 digits — Mustafa
 * confirmed ITS is compulsory even on the simple form), arrival day,
 * approximate arrival time, leaving day, adults.
 * Optional: children (0 is fine), coming-from city, needs, notes.
 *
 * Approximate times are big tap choices (Morning / Afternoon / Evening /
 * Night). Each maps to a stored time so availability and the 2-hour
 * housekeeping gap can be checked, but the label is stored too and shown
 * to the owner as approximate — the exact time is confirmed on the call.
 * The guest is never shown the mapped time as a fixed time.
 */

import { addDays, diffDays, isValidDate } from "./time";

export const APPROX_TIMES = [
  { key: "morning", label: "Morning", hint: "around 9 in the morning", time: "09:00" },
  { key: "afternoon", label: "Afternoon", hint: "around 2 in the afternoon", time: "14:00" },
  { key: "evening", label: "Evening", hint: "around 6 in the evening", time: "18:00" },
  { key: "night", label: "Night", hint: "around 9 at night", time: "21:00" },
] as const;

export type ApproxTimeKey = (typeof APPROX_TIMES)[number]["key"];

export const approxTime = (key: string) => APPROX_TIMES.find((t) => t.key === key) ?? null;

/** Overnight guests only give a leaving day; this placeholder time lets the
 *  room check run. It is labelled approximate for the owner, never fixed. */
export const SIMPLE_LEAVING_PLACEHOLDER_TIME = "11:00";

export const SIMPLE_NEEDS = [
  "Ground floor",
  "Wheelchair friendly",
  "Lift needed",
  "Early arrival",
  "Late arrival",
] as const;

export type EasyBookingField =
  | "name"
  | "phone"
  | "its"
  | "arrivalDate"
  | "arrivalTime"
  | "leavingDate"
  | "leavingTime"
  | "adults"
  | "children"
  | "city"
  | "notes";

export type EasyBookingErrors = Partial<Record<EasyBookingField, string>>;

export type EasyBookingInput = {
  name: string;
  phone: string;
  its: string;
  arrivalDate: string;
  /** ApproxTimeKey, e.g. "morning". */
  arrivalTime: string;
  leavingDate: string;
  /** ApproxTimeKey; only asked when leaving the same day. */
  leavingTime?: string;
  adults: unknown;
  children: unknown;
  city?: string;
  needs?: unknown;
  notes?: string;
};

const clean = (v: unknown, max: number) => String(v ?? "").trim().slice(0, max);
const isCount = (v: unknown, min: number, max: number) =>
  typeof v === "number" && Number.isInteger(v) && v >= min && v <= max;

export function validateEasyBooking(input: EasyBookingInput, today: string): EasyBookingErrors {
  const errors: EasyBookingErrors = {};

  if (clean(input.name, 80).length < 2) errors.name = "Please write your full name.";

  const phoneDigits = clean(input.phone, 25).replace(/\D/g, "").length;
  if (phoneDigits < 10 || phoneDigits > 15) {
    errors.phone = "Please write your mobile number. It should have 10 digits.";
  }

  // ITS is compulsory on the simple form too.
  if (!/^\d{8}$/.test(clean(input.its, 12).replace(/\s/g, ""))) {
    errors.its = "Please write your ITS number. It has 8 digits, on your ITS card.";
  }

  const arrivalOk = isValidDate(input.arrivalDate);
  const leavingOk = isValidDate(input.leavingDate);
  if (!arrivalOk) errors.arrivalDate = "Please choose the day you will come.";
  else if (input.arrivalDate < today) errors.arrivalDate = "That day has already passed. Please choose a coming day.";
  else if (input.arrivalDate > addDays(today, 365)) {
    errors.arrivalDate = "That day is too far away. Please call the owner instead.";
  }

  const arrival = approxTime(input.arrivalTime);
  if (!arrival) errors.arrivalTime = "Please tap one: Morning, Afternoon, Evening or Night.";

  if (!leavingOk) errors.leavingDate = "Please choose the day you will leave.";
  else if (arrivalOk && input.leavingDate < input.arrivalDate) {
    errors.leavingDate = "The leaving day cannot be before the coming day.";
  } else if (arrivalOk && diffDays(input.arrivalDate, input.leavingDate) > 60) {
    errors.leavingDate = "That is a very long stay. Please call the owner instead.";
  }

  // Same-day leaving (a few hours only) needs an approximate leaving time
  // that is later than the approximate arrival time.
  if (arrivalOk && leavingOk && input.leavingDate === input.arrivalDate && arrival) {
    const leaving = approxTime(input.leavingTime ?? "");
    if (!leaving) {
      errors.leavingTime = "You are leaving the same day. Please tap what time you will leave.";
    } else if (leaving.time <= arrival.time) {
      errors.leavingTime = "The leaving time must be after the coming time. Please tap a later time, or choose the next day for leaving.";
    }
  }

  if (!isCount(input.adults, 1, 20)) errors.adults = "Please tell us how many adults are coming.";
  if (!isCount(input.children, 0, 20)) errors.children = "Please tell us how many children are coming. 0 is fine.";

  // City, needs and notes are optional; only their size is capped.
  if (clean(input.city, 200).length > 60) errors.city = "Please write a shorter city name.";
  if (clean(input.notes, 1000).length > 500) errors.notes = "Please write a little less.";

  return errors;
}

export const easyBookingIsValid = (input: EasyBookingInput, today: string) =>
  Object.keys(validateEasyBooking(input, today)).length === 0;

export type EasyBookingRequest = {
  name: string;
  phone: string;
  its: string;
  city: string;
  /** Stored datetimes "YYYY-MM-DDTHH:mm" using the mapped approximate times. */
  start: string;
  end: string;
  sameDay: boolean;
  /** e.g. "Morning (around 9 in the morning)" — shown to the owner as approximate. */
  approxArrival: string;
  /** Same-day only; null for overnight (leaving day only was given). */
  approxLeaving: string | null;
  adults: number;
  children: number;
  needs: string[];
  notes: string;
};

/** Normalise a validated simple-form submission. Call only when valid. */
export function buildEasyBookingRequest(input: EasyBookingInput): EasyBookingRequest {
  const arrival = approxTime(input.arrivalTime)!;
  const sameDay = input.leavingDate === input.arrivalDate;
  const leaving = sameDay ? approxTime(input.leavingTime ?? "") : null;
  const needs = Array.isArray(input.needs)
    ? [...new Set(input.needs.map((n) => clean(n, 40)).filter((n) => (SIMPLE_NEEDS as readonly string[]).includes(n)))]
    : [];
  const guestNotes = clean(input.notes, 500);

  const notes = [
    "Simple form request — guest did not choose a room. Owner to allot and call.",
    `Approx arrival: ${arrival.label} (${arrival.hint}). Confirm the exact time on the call.`,
    sameDay && leaving
      ? `Leaving the same day, approx ${leaving.label.toLowerCase()} (${leaving.hint}). Confirm the exact time on the call.`
      : "Leaving day only was given — confirm the exact leaving time on the call.",
    needs.length ? `Needs: ${needs.join(", ")}.` : "",
    guestNotes,
  ]
    .filter(Boolean)
    .join(" ")
    .slice(0, 600);

  return {
    name: clean(input.name, 80),
    phone: clean(input.phone, 25),
    its: clean(input.its, 12).replace(/\s/g, ""),
    city: clean(input.city, 60),
    start: `${input.arrivalDate}T${arrival.time}`,
    end: `${input.leavingDate}T${leaving ? leaving.time : SIMPLE_LEAVING_PLACEHOLDER_TIME}`,
    sameDay,
    approxArrival: `${arrival.label} (${arrival.hint})`,
    approxLeaving: leaving ? `${leaving.label} (${leaving.hint})` : null,
    adults: input.adults as number,
    children: input.children as number,
    needs,
    notes,
  };
}
