import { db } from "./db";
import { getBookings } from "./data";
import type { Booking, Stay } from "./types";
import { addDays, datePart, nowIST } from "./time";

export type StayRow = { booking: Booking; stay: Stay | null };

export const emptyStay = (id: string): Stay => ({ id, arrivedAt: null, departedAt: null, guests: [], staffNote: "", updatedAt: "" });

export async function getStays(): Promise<Map<string, Stay>> {
  return new Map((await db.list<Stay>("stays")).map((s) => [s.id, s]));
}

/** Confirmed bookings that are not over yet, or ended in the last few days, with what staff have recorded. */
export async function getStaffRows(): Promise<{ rows: StayRow[]; today: string; now: string }> {
  const [bookings, stays] = await Promise.all([getBookings(), getStays()]);
  const n = nowIST();
  const cutoff = addDays(n.date, -3);
  const rows = bookings
    .filter((b) => b.status === "confirmed" && datePart(b.end) >= cutoff)
    .map((b) => ({ booking: b, stay: stays.get(b.id) ?? null }));
  return { rows, today: n.date, now: n.dt };
}

export type Phase = "coming" | "in" | "left";
/** Where a booking is: not arrived, staying, or departed. */
export const phase = (r: StayRow): Phase => (r.stay?.departedAt ? "left" : r.stay?.arrivedAt ? "in" : "coming");
