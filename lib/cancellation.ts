import { bookingTotal } from "./payments";
import { fmtDate, fmtDT, isValidDate, money } from "./time";
import {
  CANCELLATION_REASONS,
  PAYMENT_METHODS,
  type Booking,
  type BookingCancellation,
  type CancellationReason,
  type PaymentMethod,
  type RefundStatus,
} from "./types";

export type CancellationInput = {
  reason: string;
  note: string;
  charge: number;
  refundStatus: string;
  refundMethod: string;
  refundDate: string;
  refundReference: string;
  includeReasonInMessage: boolean;
  arrivedOverride: boolean;
};

export type RefundUpdateInput = {
  refundStatus: string;
  refundMethod: string;
  refundDate: string;
  refundReference: string;
};

type Validated<T> = { ok: true; value: T } | { ok: false; error: string };

const clean = (v: unknown, max: number) => String(v ?? "").trim().slice(0, max);

/** Refund owed back to the guest: what was received, less the charge kept. */
export const refundFor = (received: number, charge: number) =>
  Math.max(0, Math.round(received || 0) - Math.round(charge || 0));

/** Extra the guest still owes when the charge is more than was received. */
export const stillToCollectFor = (received: number, charge: number) =>
  Math.max(0, Math.round(charge || 0) - Math.round(received || 0));

function validateRefundFields(
  refundAmount: number,
  input: { refundStatus: string; refundMethod: string; refundDate: string; refundReference: string },
  today: string,
): Validated<{
  refundStatus: RefundStatus;
  refundMethod: PaymentMethod | null;
  refundDate: string | null;
  refundReference: string;
}> {
  if (refundAmount <= 0) {
    return { ok: true, value: { refundStatus: "none", refundMethod: null, refundDate: null, refundReference: "" } };
  }
  if (input.refundStatus !== "pending" && input.refundStatus !== "refunded") {
    return { ok: false, error: "Choose whether the refund is pending or already refunded." };
  }
  if (input.refundStatus === "pending") {
    return { ok: true, value: { refundStatus: "pending", refundMethod: null, refundDate: null, refundReference: "" } };
  }
  const method = PAYMENT_METHODS.find((m) => m === input.refundMethod);
  if (!method) return { ok: false, error: "Choose how the refund was paid." };
  const date = clean(input.refundDate, 10);
  if (!isValidDate(date)) return { ok: false, error: "Choose the date the refund was paid." };
  if (date > today) return { ok: false, error: "The refund date cannot be in the future." };
  return {
    ok: true,
    value: { refundStatus: "refunded", refundMethod: method, refundDate: date, refundReference: clean(input.refundReference, 200) },
  };
}

/** Shared client/server validation for the cancel dialog. */
export function validateCancellationInput(
  input: CancellationInput,
  received: number,
  today: string,
): Validated<{
  reason: CancellationReason;
  note: string;
  charge: number;
  refundAmount: number;
  refundStatus: RefundStatus;
  refundMethod: PaymentMethod | null;
  refundDate: string | null;
  refundReference: string;
  includeReasonInMessage: boolean;
  arrivedOverride: boolean;
}> {
  const reason = CANCELLATION_REASONS.find((r) => r === input.reason);
  if (!reason) return { ok: false, error: "Choose a reason for cancelling." };
  const charge = Math.round(Number(input.charge));
  if (!Number.isFinite(charge) || charge < 0 || charge > 10_000_000) {
    return { ok: false, error: "Enter the cancellation charge, or 0 for no charge." };
  }
  const refundAmount = refundFor(received, charge);
  const refund = validateRefundFields(refundAmount, input, today);
  if (!refund.ok) return refund;
  return {
    ok: true,
    value: {
      reason,
      note: clean(input.note, 400),
      charge,
      refundAmount,
      ...refund.value,
      includeReasonInMessage: Boolean(input.includeReasonInMessage),
      arrivedOverride: Boolean(input.arrivedOverride),
    },
  };
}

/** Validation for marking a refund paid later, or correcting it back to pending. */
export function validateRefundUpdate(
  input: RefundUpdateInput,
  refundAmount: number,
  today: string,
): Validated<{
  refundStatus: RefundStatus;
  refundMethod: PaymentMethod | null;
  refundDate: string | null;
  refundReference: string;
}> {
  if (refundAmount <= 0) return { ok: false, error: "There is no refund due on this cancellation." };
  return validateRefundFields(refundAmount, input, today);
}

/**
 * Move the active cancellation into history when a booking leaves the
 * cancelled state, so a later second cancellation never loses the first.
 */
export function archiveCancellation(booking: Booking): Booking {
  if (!booking.cancellation) return { ...booking, cancellation: null };
  return {
    ...booking,
    cancellation: null,
    cancellationHistory: [...(booking.cancellationHistory ?? []), booking.cancellation],
  };
}

/** Every cancellation record on a booking, active first, then history. */
export const allCancellations = (booking: Booking): BookingCancellation[] => [
  ...(booking.cancellation ? [booking.cancellation] : []),
  ...(booking.cancellationHistory ?? []),
];

/** Plain refund state for lists: "Refund ₹1,000 pending" and friends. */
export function refundLabel(c: BookingCancellation): string {
  const still = stillToCollectFor(c.receivedSnapshot, c.charge);
  if (still > 0) return `${money(still)} still to collect`;
  if (c.refundStatus === "pending") return `Refund ${money(c.refundAmount)} pending`;
  if (c.refundStatus === "refunded") {
    return `Refunded ${money(c.refundAmount)}${c.refundMethod ? ` via ${c.refundMethod}` : ""}${c.refundDate ? ` on ${fmtDate(c.refundDate)}` : ""}`;
  }
  return "No refund due";
}

/**
 * The WhatsApp cancellation text. Money figures come from the cancellation
 * snapshot, never from later edits. A legacy cancellation with no snapshot
 * (cancelled before this flow existed) invents no charge or refund.
 */
export function cancellationText(booking: Booking, roomNames: string[], received: number = booking.advance): string {
  const c = booking.cancellation ?? null;
  const total = c ? c.totalSnapshot : bookingTotal(booking);
  const receivedAmount = c ? c.receivedSnapshot : Math.max(0, received || 0);
  const lines = [
    "Booking cancelled.",
    "",
    `${roomNames.length === 1 ? "Room" : "Rooms"}: ${roomNames.join(", ") || "To be allotted"}`,
    `Check-in: ${fmtDT(booking.start)}`,
    `Check-out: ${fmtDT(booking.end)}`,
    total == null
      ? `Total: To be confirmed  Received: ${money(receivedAmount)}`
      : `Total: ${money(total)}  Received: ${money(receivedAmount)}`,
  ];

  if (c) {
    lines.push(`Cancellation charge: ${money(c.charge)}`);
    const still = stillToCollectFor(c.receivedSnapshot, c.charge);
    if (still > 0) {
      lines.push(`Amount still to pay: ${money(still)}`);
    } else if (c.refundStatus === "pending") {
      lines.push(`Refund: ${money(c.refundAmount)} pending`);
    } else if (c.refundStatus === "refunded") {
      lines.push(
        `Refund: ${money(c.refundAmount)} refunded${c.refundMethod ? ` via ${c.refundMethod}` : ""}${c.refundDate ? ` on ${fmtDate(c.refundDate)}` : ""}`,
      );
    } else {
      lines.push("No refund due");
    }
    if (c.includeReasonInMessage) lines.push("", `Reason: ${c.reason}`);
  }

  lines.push("", "Please contact us if this cancellation was not requested by you.");
  return lines.join("\n");
}

/**
 * Cancellation money for one month, without double-counting received money.
 * Charges retained and refunds pending are counted in the month the booking
 * was cancelled; refunds paid in the month the refund was actually paid.
 * Archived cancellations count too — that money really moved.
 */
export function cancellationMonthSummary(bookings: Booking[], ym: string) {
  let chargesRetained = 0;
  let stillToCollect = 0;
  let refundsPending = 0;
  let refundsPaid = 0;
  let count = 0;
  for (const b of bookings) {
    for (const c of allCancellations(b)) {
      if (c.cancelledAt.startsWith(ym)) {
        count += 1;
        chargesRetained += Math.min(c.charge, c.receivedSnapshot);
        stillToCollect += stillToCollectFor(c.receivedSnapshot, c.charge);
        if (c.refundStatus === "pending") refundsPending += c.refundAmount;
      }
      if (c.refundStatus === "refunded" && c.refundDate?.startsWith(ym)) {
        refundsPaid += c.refundAmount;
      }
    }
  }
  return { chargesRetained, stillToCollect, refundsPending, refundsPaid, count };
}
