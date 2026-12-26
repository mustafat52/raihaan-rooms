import { overlaps, staysTooClose } from "./availability";
import { nightPrice, quote } from "./pricing";
import type { RateRule } from "./types";
import { addDays, datePart, joinDT } from "./time";

/** Only what visitors may see: which rooms are taken and when. No names, phones or notes. */
export type Busy = { roomId: string; start: string; end: string; kind: "booking" | "block" };

export const isTime = (t: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t);

/**
 * Exact availability for a stay with real arrival/departure times.
 * Blank or invalid times never invent a check-in/checkout time, so this
 * returns false; callers that need to distinguish "unknown" from "free"
 * should use roomAvailability below.
 */
export function roomBusy(
  busy: Busy[],
  roomId: string,
  checkIn: string,
  checkOut: string,
  arrival = "",
  departure = "",
): boolean {
  if (!checkIn || !checkOut || checkOut <= checkIn || !isTime(arrival) || !isTime(departure)) return false;
  const a = { start: joinDT(checkIn, arrival), end: joinDT(checkOut, departure) };
  if (a.end <= a.start) return false;
  return busy.some((b) => b.roomId === roomId && (b.kind === "block" ? overlaps(a, b) : staysTooClose(a, b)));
}

/**
 * Date-only certainty: does a confirmed booking/lock occupy the night that
 * starts on `date` (it begins on/before that date and ends after it)?
 * A guest leaving that morning or arriving that evening does not occupy
 * the night, so date-only views must not mark it booked.
 */
export function nightOccupied(busy: Busy[], roomId: string, date: string): boolean {
  return busy.some((b) => b.roomId === roomId && datePart(b.start) <= date && date < datePart(b.end));
}

/** True when some night in [checkIn, checkOut) is occupied, whatever the exact times. */
export function rangeHasOccupiedNight(busy: Busy[], roomId: string, checkIn: string, checkOut: string): boolean {
  if (!checkIn || !checkOut || checkOut <= checkIn) return false;
  for (let d = checkIn; d < checkOut; d = addDays(d, 1)) {
    if (nightOccupied(busy, roomId, d)) return true;
  }
  return false;
}

export type RoomAvailability = "unknown" | "free" | "busy";

/**
 * "busy" is certain (exact-time clash, or an occupied night in range).
 * "free" is only claimed once exact times are known. With dates alone the
 * honest answer is "unknown": availability depends on the chosen times and
 * the 2-hour housekeeping gap around neighbouring guests.
 */
export function roomAvailability(
  busy: Busy[],
  roomId: string,
  checkIn: string,
  checkOut: string,
  arrival = "",
  departure = "",
): RoomAvailability {
  if (!checkIn || !checkOut || checkOut <= checkIn) return "unknown";
  if (rangeHasOccupiedNight(busy, roomId, checkIn, checkOut)) return "busy";
  if (!isTime(arrival) || !isTime(departure)) return "unknown";
  return roomBusy(busy, roomId, checkIn, checkOut, arrival, departure) ? "busy" : "free";
}

/** The first arrival date on or after `from` free for this many nights at these exact times. */
export function nextFreeDate(busy: Busy[], roomId: string, from: string, nights: number, arrival = "", departure = ""): string | null {
  if (!isTime(arrival) || !isTime(departure)) return null;
  for (let i = 0; i < 180; i++) {
    const d = addDays(from, i);
    if (!roomBusy(busy, roomId, d, addDays(d, Math.max(1, nights)), arrival, departure)) return d;
  }
  return null;
}

/** Is the night starting on `date` occupied? Date-only: morning departures / evening arrivals do not count. */
export function nightBusy(busy: Busy[], roomId: string, date: string): boolean {
  return nightOccupied(busy, roomId, date);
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

export function stayQuote(roomId: string, base: number | null, rules: RateRule[], checkIn: string, checkOut: string) {
  if (!checkIn || !checkOut || checkOut <= checkIn) return null;
  return quote(roomId, checkIn, checkOut, base, rules);
}
