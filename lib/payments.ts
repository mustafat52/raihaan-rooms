import type { Booking, Payment } from "./types";

export type PaymentStatus = "paid" | "part-paid" | "due" | "unpriced";

/** Total the rooms were given for. Null when any room has no amount yet, so a partial sum is never presented as the full bill. */
export function bookingTotal(booking: Booking): number | null {
  if (booking.rooms.length === 0 || booking.rooms.some((r) => r.amount == null)) return null;
  return booking.rooms.reduce((sum, r) => sum + (r.amount ?? 0), 0);
}

/** Sum of priced room lines only; used where an older screen needs a number even before every room is priced. */
export const pricedRoomTotal = (booking: Booking) =>
  booking.rooms.reduce((sum, r) => sum + (r.amount ?? 0), 0);

/**
 * Money actually received: the legacy advance recorded on the booking plus
 * every payment entry. When the first payment is recorded the advance is
 * converted into an entry and cleared, so it is never counted twice.
 */
export function receivedFor(booking: Booking, payments: Payment[]): number {
  return Math.max(0, booking.advance || 0) +
    payments.filter((p) => p.bookingId === booking.id).reduce((sum, p) => sum + Math.max(0, p.amount || 0), 0);
}

export function paymentSummary(booking: Booking, payments: Payment[]) {
  const total = bookingTotal(booking);
  const received = receivedFor(booking, payments);
  const balance = total == null ? null : Math.max(0, total - received);
  const status: PaymentStatus =
    total == null ? "unpriced" : balance === 0 ? "paid" : received > 0 ? "part-paid" : "due";
  return { total, received, balance, status };
}

export type PaymentSummary = ReturnType<typeof paymentSummary>;

export const paymentStatusLabel = (status: PaymentStatus): string =>
  status === "paid" ? "Paid" : status === "part-paid" ? "Part-paid" : status === "due" ? "Due" : "Price not set yet";

const inr = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;

/** One compact, read-only line for staff rows: what the room was given for, received, and balance. */
export function paymentLine(summary: PaymentSummary): string {
  if (summary.total == null || summary.balance == null) {
    return summary.received > 0
      ? `Price not set yet · Received ${inr(summary.received)}`
      : "Price not set yet";
  }
  if (summary.status === "paid") return `Paid in full · ${inr(summary.total)}`;
  return `Given for ${inr(summary.total)} · Received ${inr(summary.received)} · Balance ${inr(summary.balance)}`;
}

export const paymentsByBooking = (payments: Payment[]) => {
  const map = new Map<string, Payment[]>();
  for (const p of payments) map.set(p.bookingId, [...(map.get(p.bookingId) ?? []), p]);
  for (const list of map.values()) list.sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
  return map;
};
