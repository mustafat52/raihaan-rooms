import type { Block, Booking } from "./types";
import { addDays, datePart } from "./time";

export type Range = { start: string; end: string };

/** Two stays clash only if each starts before the other ends, so a 11:00 check-out and a 12:00 check-in on the same day are fine. */
export const overlaps = (a: Range, b: Range) => a.start < b.end && b.start < a.end;

export type Conflict = {
  kind: "booking" | "block";
  id: string;
  label: string;
  start: string;
  end: string;
};

/** Only confirmed bookings and the owner's locks stop a room being booked. Requests do not. */
export function findConflicts(
  roomId: string,
  range: Range,
  bookings: Booking[],
  blocks: Block[],
  ignoreBookingId?: string,
): Conflict[] {
  const out: Conflict[] = [];
  for (const b of bookings) {
    if (b.status !== "confirmed" || b.id === ignoreBookingId) continue;
    if (!b.rooms.some((r) => r.roomId === roomId)) continue;
    if (overlaps(range, b)) out.push({ kind: "booking", id: b.id, label: b.name, start: b.start, end: b.end });
  }
  for (const k of blocks) {
    if (!k.roomIds.includes(roomId)) continue;
    if (overlaps(range, k)) out.push({ kind: "block", id: k.id, label: k.reason || "Locked", start: k.start, end: k.end });
  }
  return out;
}

export type DayStatus =
  | { kind: "free" }
  | { kind: "partial" }
  | { kind: "booked"; booking: Booking }
  | { kind: "blocked"; block: Block };

/** What a room looks like for the night starting on `date`. "partial" means busy for part of that day only. */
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
    bookings.some((b) => b.status === "confirmed" && b.rooms.some((r) => r.roomId === roomId) && overlaps(day, b)) ||
    blocks.some((k) => k.roomIds.includes(roomId) && overlaps(day, k));
  return touched ? { kind: "partial" } : { kind: "free" };
}
