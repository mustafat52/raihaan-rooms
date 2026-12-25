import { db } from "./db";
import { getBookingsEndingFrom, getRoomStatuses } from "./data";
import type { Booking, RoomStatus, Stay } from "./types";
import { addDays, datePart, nowIST, todayIST } from "./time";

export type StayRow = { booking: Booking; stay: Stay | null };

export const emptyStay = (id: string): Stay => ({ id, arrivedAt: null, departedAt: null, guests: [], staffNote: "", updatedAt: "" });

export async function getStays(ids?: string[]): Promise<Map<string, Stay>> {
  const rows = ids?.length
    ? await db.list<Stay>("stays", [{ field: "id", in: ids }])
    : await db.list<Stay>("stays");
  return new Map(rows.map((s) => [s.id, s]));
}

/** Confirmed bookings that are not over yet, or ended in the last few days, with what staff have recorded. */
export async function getStaffRows(): Promise<{ rows: StayRow[]; today: string; now: string }> {
  const n = nowIST();
  const cutoff = addDays(n.date, -3);
  // Only bookings that ended in the last few days or are still to come —
  // not the whole history — and only their stay records.
  const bookings = await getBookingsEndingFrom(cutoff);
  const stays = await getStays(bookings.filter((b) => b.status === "confirmed").map((b) => b.id));
  const rows = bookings
    .filter((b) => b.status === "confirmed" && datePart(b.end) >= cutoff)
    .map((b) => ({ booking: b, stay: stays.get(b.id) ?? null }));
  return { rows, today: n.date, now: n.dt };
}

export type Phase = "coming" | "in" | "left";
/** Where a booking is: not arrived, staying, or departed. */
export const phase = (r: StayRow): Phase => (r.stay?.departedAt ? "left" : r.stay?.arrivedAt ? "in" : "coming");

/** Staff only need recent and near bookings; older/far ones stay owner-only. */
export function staffCanSee(booking: Booking): boolean {
  const today = todayIST();
  return datePart(booking.end) >= addDays(today, -7) && datePart(booking.start) <= addDays(today, 30);
}

export { getRoomStatuses };
export type { RoomStatus };
