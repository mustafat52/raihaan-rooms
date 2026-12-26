import type { Block, Booking } from "./types";
import { addDays, datePart } from "./time";

export type Range = { start: string; end: string };

/** Every room needs two full hours of housekeeping between one guest leaving and the next arriving. */
export const HOUSEKEEPING_BUFFER_MINUTES = 120;

const minutes = (dt: string) => Date.parse(`${dt}:00Z`) / 60_000;

/** Plain overlap, used for owner locks and to tell a clash apart from a too-short housekeeping gap. */
export const overlaps = (a: Range, b: Range) => a.start < b.end && b.start < a.end;

/**
 * True when two guest stays overlap OR sit closer than the housekeeping
 * buffer in either direction. Exactly two hours apart is allowed.
 */
export function staysTooClose(a: Range, b: Range): boolean {
  if (overlaps(a, b)) return true;
  const gap = a.end <= b.start ? minutes(b.start) - minutes(a.end) : minutes(a.start) - minutes(b.end);
  return gap < HOUSEKEEPING_BUFFER_MINUTES;
}

export const addMinutes = (dt: string, amount: number) =>
  new Date(Date.parse(`${dt}:00Z`) + amount * 60_000).toISOString().slice(0, 16);

export type Conflict = {
  kind: "booking" | "block";
  id: string;
  label: string;
  start: string;
  end: string;
  /** "buffer" means the stays do not overlap, but housekeeping would get less than two hours. */
  reason: "overlap" | "buffer";
  /** For a buffer clash after the other guest: the first arrival time that works. */
  earliestArrival?: string;
  /** For a buffer clash before the other guest: the last checkout time that works. */
  latestCheckout?: string;
};

/**
 * Only confirmed bookings and the owner's locks stop a room being booked.
 * Requests do not. The housekeeping buffer applies between guest bookings
 * only; an owner lock simply cannot overlap a booking.
 */
export function findConflicts(
  roomId: string,
  range: Range,
  bookings: Booking[],
  blocks: Block[],
  ignoreBookingId?: string,
  options: { housekeepingBuffer?: boolean } = {},
): Conflict[] {
  const buffer = options.housekeepingBuffer !== false;
  const out: Conflict[] = [];
  for (const b of bookings) {
    if (b.status !== "confirmed" || b.id === ignoreBookingId) continue;
    if (!b.rooms.some((r) => r.roomId === roomId)) continue;
    if (overlaps(range, b)) {
      out.push({ kind: "booking", id: b.id, label: b.name, start: b.start, end: b.end, reason: "overlap" });
    } else if (buffer && staysTooClose(range, b)) {
      out.push({
        kind: "booking",
        id: b.id,
        label: b.name,
        start: b.start,
        end: b.end,
        reason: "buffer",
        ...(b.end <= range.start
          ? { earliestArrival: addMinutes(b.end, HOUSEKEEPING_BUFFER_MINUTES) }
          : { latestCheckout: addMinutes(b.start, -HOUSEKEEPING_BUFFER_MINUTES) }),
      });
    }
  }
  for (const k of blocks) {
    if (!k.roomIds.includes(roomId)) continue;
    if (overlaps(range, k)) {
      out.push({ kind: "block", id: k.id, label: k.reason || "Locked", start: k.start, end: k.end, reason: "overlap" });
    }
  }
  return out;
}

export type DayStatus =
  | { kind: "free" }
  | { kind: "partial" }
  | { kind: "booked"; booking: Booking }
  | { kind: "blocked"; block: Block };

/** What a room looks like for the night starting on `date`. "partial" means busy, or in housekeeping turnaround, for part of that day. */
export function dayStatus(roomId: string, date: string, bookings: Booking[], blocks: Block[]): DayStatus {
  for (const b of bookings) {
    if (b.status !== "confirmed" || !b.rooms.some((r) => r.roomId === roomId)) continue;
    if (datePart(b.start) <= date && date < datePart(b.end)) return { kind: "booked", booking: b };
  }
  for (const k of blocks) {
    if (!k.roomIds.includes(roomId)) continue;
    if (datePart(k.start) <= date && date < datePart(k.end)) return { kind: "blocked", block: k };
  }
  const day = { start: `${date}T00:00`, end: `${addDays(date, 1)}T00:00` };
  const touched =
    bookings.some(
      (b) =>
        b.status === "confirmed" &&
        b.rooms.some((r) => r.roomId === roomId) &&
        // The two housekeeping hours on either side of a stay count as busy on the calendar too.
        overlaps(day, { start: addMinutes(b.start, -HOUSEKEEPING_BUFFER_MINUTES), end: addMinutes(b.end, HOUSEKEEPING_BUFFER_MINUTES) }),
    ) || blocks.some((k) => k.roomIds.includes(roomId) && overlaps(day, k));
  return touched ? { kind: "partial" } : { kind: "free" };
}
