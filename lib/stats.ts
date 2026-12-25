/** Minimal room shape the stats need (keeps this module dependency-light). */
export type AdminRoom = { id: string; name: string; active: boolean };
import type { Booking } from "./types";
import { addDays, datePart, monthDates, shiftMonth } from "./time";
import { stayNights } from "./pricing";

const confirmed = (bookings: Booking[]) => bookings.filter((b) => b.status === "confirmed");

export type RoomStat = { roomId: string; name: string; nights: number; revenue: number; bookings: number };

/** Nights each room was booked between two dates (to is not included), and the money charged for them. */
export function roomStats(bookings: Booking[], rooms: AdminRoom[], from: string, to: string): RoomStat[] {
  const map = new Map<string, RoomStat>(
    rooms.map((r) => [r.id, { roomId: r.id, name: r.name, nights: 0, revenue: 0, bookings: 0 }]),
  );
  for (const b of confirmed(bookings)) {
    // A daytime visit (same date in and out) is not a booked night.
    const nights = datePart(b.start) === datePart(b.end) ? [] : stayNights(b.start, b.end);
    const inside = nights.filter((d) => d >= from && d < to).length;
    const checkIn = datePart(b.start);
    for (const line of b.rooms) {
      const s = map.get(line.roomId);
      if (!s) continue;
      s.nights += inside;
      if (checkIn >= from && checkIn < to) {
        s.revenue += line.amount ?? 0;
        s.bookings += 1;
      }
    }
  }
  return [...map.values()];
}

export function monthStats(ym: string, bookings: Booking[], rooms: AdminRoom[]) {
  const dates = monthDates(ym);
  const from = dates[0];
  const to = addDays(dates[dates.length - 1], 1);
  const per = roomStats(bookings, rooms, from, to);
  const nights = per.reduce((s, r) => s + r.nights, 0);
  const revenue = per.reduce((s, r) => s + r.revenue, 0);
  const active = rooms.filter((r) => r.active).length || rooms.length;
  const count = confirmed(bookings).filter((b) => datePart(b.start) >= from && datePart(b.start) < to).length;
  return {
    revenue,
    nights,
    bookings: count,
    occupancy: Math.min(100, Math.round((nights / (active * dates.length)) * 100)),
    perRoom: per.sort((a, b) => b.nights - a.nights || b.revenue - a.revenue),
  };
}

export function lastMonths(ym: string, n: number, bookings: Booking[], rooms: AdminRoom[]) {
  return Array.from({ length: n }, (_, i) => shiftMonth(ym, i - (n - 1))).map((m) => ({
    ym: m,
    ...monthStats(m, bookings, rooms),
  }));
}

/** Rooms in use on the night starting on `date`. */
export function roomsInUse(date: string, bookings: Booking[], blocksCount = 0): number {
  const ids = new Set<string>();
  for (const b of confirmed(bookings)) {
    if (datePart(b.start) <= date && date < datePart(b.end)) b.rooms.forEach((r) => ids.add(r.roomId));
  }
  return ids.size + blocksCount;
}
