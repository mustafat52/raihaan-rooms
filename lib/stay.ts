import { ADMIN } from "./admin-config";
import { overlaps } from "./availability";
import { nightPrice, quote } from "./pricing";
import type { RateRule } from "./types";
import { addDays, fmtTime, joinDT } from "./time";

/** Same-day stays ("day use"): a room used for some hours between two overnight guests. */
export const DAY_USE = {
  minHours: 3,
  maxHours: 12,
  defaultPercent: 50,
  defaultStart: "09:00",
  defaultEnd: "18:00",
} as const;

export type StayWindow = {
  kind: "night" | "day";
  start: string;
  end: string;
  /** Dates charged: nights for an overnight stay, 1 for day use. */
  nights: number;
  hours: number;
};

export type StayResult = { ok: true; w: StayWindow } | { ok: false; reason: string };

const minutes = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));

/** Turns the dates and times a guest typed into one stay. Null while the dates are not filled in. */
export function stayWindow(checkIn: string, checkOut: string, arrival = "", departure = ""): StayResult | null {
  if (!checkIn || !checkOut) return null;
  if (checkOut < checkIn) return { ok: false, reason: "Departure is before arrival." };
  if (checkOut === checkIn) {
    const from = arrival || DAY_USE.defaultStart;
    const to = departure || DAY_USE.defaultEnd;
    const hours = (minutes(to) - minutes(from)) / 60;
    if (hours <= 0) return { ok: false, reason: "Departure time must be after arrival time." };
    if (hours < DAY_USE.minHours) return { ok: false, reason: `Day use is at least ${DAY_USE.minHours} hours.` };
    if (hours > DAY_USE.maxHours) return { ok: false, reason: `Day use is up to ${DAY_USE.maxHours} hours. For longer, choose a later departure date.` };
    return { ok: true, w: { kind: "day", start: joinDT(checkIn, from), end: joinDT(checkIn, to), nights: 1, hours } };
  }
  const start = joinDT(checkIn, arrival || ADMIN.checkInTime);
  const end = joinDT(checkOut, departure || ADMIN.checkOutTime);
  const nights = Math.round((Date.parse(`${checkOut}T00:00:00Z`) - Date.parse(`${checkIn}T00:00:00Z`)) / 86400000);
  return { ok: true, w: { kind: "night", start, end, nights, hours: nights * 24 } };
}

export const windowBusy = (busy: { roomId: string; start: string; end: string }[], roomId: string, w: { start: string; end: string }) =>
  busy.some((b) => b.roomId === roomId && overlaps(w, b));

/** Price of a day use: a share of that day's night price (weekend, festival and date rules included), rounded to ₹10. */
export function dayUsePrice(roomId: string, date: string, base: number | null, rules: RateRule[], percent: number): number | null {
  const p = nightPrice(roomId, date, base, rules).price;
  if (p == null) return null;
  return Math.max(10, Math.round((p * percent) / 100 / 10) * 10);
}

export type StayPrice = { total: number | null; text: string; perNight: number | null };

export function priceWindow(
  roomId: string,
  base: number | null,
  rules: RateRule[],
  w: StayWindow,
  percent: number,
): StayPrice {
  const date = w.start.slice(0, 10);
  if (w.kind === "day") {
    const total = dayUsePrice(roomId, date, base, rules, percent);
    return { total, perNight: total, text: `Day use, ${fmtTime(w.start.slice(11))} to ${fmtTime(w.end.slice(11))}` };
  }
  const q = quote(roomId, date, addDays(date, w.nights), base, rules);
  return { total: q.total, perNight: q.total == null ? null : Math.round(q.total / w.nights), text: `${w.nights} night${w.nights === 1 ? "" : "s"}` };
}
