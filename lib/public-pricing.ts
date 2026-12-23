import { nightPrice, quote } from "./pricing";
import type { Busy } from "./public-data";
import type { RateRule } from "./types";
import { stayWindow, windowBusy } from "./stay";
import { addDays } from "./time";

/** Is the room taken at any point between these two dates (check-in and check-out times applied)? */
export function roomBusy(
  busy: Busy[],
  roomId: string,
  checkIn: string,
  checkOut: string,
  arrival = "",
  departure = "",
): boolean {
  const r = stayWindow(checkIn, checkOut, arrival, departure);
  if (!r || !r.ok) return false;
  return windowBusy(busy, roomId, r.w);
}

/** The first arrival date on or after `from` when the room is free for this many nights (looks half a year ahead). */
export function nextFreeDate(busy: Busy[], roomId: string, from: string, nights: number, arrival = "", departure = ""): string | null {
  for (let i = 0; i < 180; i++) {
    const d = addDays(from, i);
    if (!roomBusy(busy, roomId, d, addDays(d, Math.max(1, nights)), arrival, departure)) return d;
  }
  return null;
}

/** Is this one night (check-in day to the next morning) taken? */
export function nightBusy(busy: Busy[], roomId: string, date: string): boolean {
  return roomBusy(busy, roomId, date, addDays(date, 1));
}

export type PriceSummary = { base: number | null; low: number | null; high: number | null };

/** The usual price, and the lowest and highest nightly price over the next year. */
export function priceSummary(roomId: string, base: number | null, rules: RateRule[], from: string): PriceSummary {
  let low: number | null = null;
  let high: number | null = null;
  for (let i = 0; i < 365; i++) {
    const p = nightPrice(roomId, addDays(from, i), base, rules).price;
    if (p == null) continue;
    low = low == null ? p : Math.min(low, p);
    high = high == null ? p : Math.max(high, p);
  }
  return { base, low, high };
}

/** Overnight stays only. Day use is priced with priceWindow in lib/stay.ts. */
export function stayQuote(roomId: string, base: number | null, rules: RateRule[], checkIn: string, checkOut: string) {
  if (!checkIn || !checkOut || checkOut <= checkIn) return null;
  return quote(roomId, checkIn, checkOut, base, rules);
}
