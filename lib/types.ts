export type BookingStatus = "pending" | "confirmed" | "cancelled";

export const CANCELLATION_REASONS = [
  "Guest requested",
  "Guest unreachable / no response",
  "Payment not received",
  "Duplicate enquiry",
  "Property issue",
  "Other",
] as const;
export type CancellationReason = (typeof CANCELLATION_REASONS)[number];

export type RefundStatus = "pending" | "refunded" | "none";

/**
 * Snapshot taken when a booking is cancelled. Money figures are frozen here so
 * later payment-entry edits cannot silently rewrite what the guest was told.
 * Stored on the booking document itself — no SQL migration.
 */
export type BookingCancellation = {
  /** India-time datetime the cancellation was saved, "YYYY-MM-DDTHH:mm". */
  cancelledAt: string;
  previousStatus: "pending" | "confirmed";
  reason: CancellationReason;
  /** Internal detail. Never sent to the guest. */
  note: string;
  /** Room total at cancellation; null when the booking was never priced. */
  totalSnapshot: number | null;
  /** Legacy advance + payment entries at cancellation, counted once. */
  receivedSnapshot: number;
  charge: number;
  refundAmount: number;
  refundStatus: RefundStatus;
  refundMethod: PaymentMethod | null;
  /** India-time date the refund was paid, YYYY-MM-DD. */
  refundDate: string | null;
  refundReference: string;
  includeReasonInMessage: boolean;
  /** Guest had already arrived and not departed; admin explicitly overrode. */
  arrivedOverride: boolean;
  /** Guest had already departed — this cancellation is a record correction. */
  recordCorrection: boolean;
};

/** One room inside a booking, with the amount charged for the whole stay (null = not priced yet). */
export type BookingRoom = { roomId: string; amount: number | null };

/** Dates and times are India time, written "YYYY-MM-DDTHH:mm". */
export type Booking = {
  id: string;
  status: BookingStatus;
  /** "simple" = the elderly-first /easy-booking form; owner allots the room. */
  source: "website" | "manual" | "simple";
  /** Simple form only: approximate arrival label, e.g. "Morning (around 9 in the morning)". */
  approxArrival?: string;
  /** Simple form same-day only: approximate leaving label. Null/absent overnight. */
  approxLeaving?: string | null;
  /** Simple form only: ticked needs, e.g. ["Ground floor", "Lift needed"]. */
  needs?: string[];
  name: string;
  phone: string;
  its: string;
  city: string;
  rooms: BookingRoom[];
  start: string;
  end: string;
  adults: number;
  children: number;
  advance: number;
  notes: string;
  /** Active cancellation snapshot; present only while status is "cancelled". */
  cancellation?: BookingCancellation | null;
  /** Earlier cancellations, kept when a cancelled booking is re-confirmed. */
  cancellationHistory?: BookingCancellation[];
  createdAt: string;
  updatedAt: string;
};

/** One person staying, recorded by the staff at the property. ID photos are private files, never public links. */
export type Guest = {
  id: string;
  name: string;
  /** Optional in the type only so older stay records still load; new saves require it. */
  phone?: string;
  /** 8-digit ITS number. Older records may have this empty until edited. */
  its: string;
  idType: string;
  /** Keys of private ID photos (see lib/id-storage.ts). */
  idPhotos: string[];
};

/** What actually happened for a confirmed booking: real arrival and departure, and who came. One per booking. */
export type Stay = {
  /** Same id as the booking. */
  id: string;
  arrivedAt: string | null;
  departedAt: string | null;
  guests: Guest[];
  staffNote: string;
  updatedAt: string;
};

/** Dates the owner locks by hand (maintenance, family use, a booking made outside the site). */
export type Block = {
  id: string;
  roomIds: string[];
  start: string;
  end: string;
  reason: string;
  createdAt: string;
};

export type RuleKind = "weekday" | "dates" | "hijri";

export type RateRule = {
  id: string;
  name: string;
  kind: RuleKind;
  /** kind = weekday: 0 = Sunday ... 6 = Saturday */
  weekdays: number[];
  /** kind = dates: inclusive ISO dates */
  from: string;
  to: string;
  /** kind = hijri: Fatemi month (1-12) and day, repeats every year */
  hMonthFrom: number;
  hDayFrom: number;
  hMonthTo: number;
  hDayTo: number;
  /** empty = every room */
  roomIds: string[];
  /** set = fixed price per night, percent = change the base price by this % */
  mode: "set" | "percent";
  value: number;
  createdAt: string;
};

import type { Room } from "./rooms";

/** What the owner can change about a room from the admin. Anything left out falls back to lib/rooms.ts. */
export type RoomEdits = Partial<
  Pick<Room, "name" | "category" | "typeLabel" | "floor" | "sleeps" | "beds" | "bathroom" | "kitchen" | "ac" | "tv" | "amenities" | "description" | "images">
>;

export type RoomSetting = { id: string; baseRate: number | null; active: boolean; edits?: RoomEdits };

/** Housekeeping state for one room, set by staff. No record means "ready". */
export type RoomStatus = {
  id: string;
  status: "ready" | "needs-cleaning";
  /** Booking the room was last cleaned after, so a new departure re-flags it. */
  cleanedAfterBookingId?: string;
  updatedAt: string;
};

export const PAYMENT_METHODS = ["Cash", "UPI", "Bank transfer", "Card", "Other"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

/** One amount received from a guest. The older booking.advance remains an opening amount until it is materialised as a payment entry. */
export type Payment = {
  id: string;
  bookingId: string;
  amount: number;
  /** India-time calendar date, YYYY-MM-DD. */
  date: string;
  method: PaymentMethod;
  note: string;
  createdAt: string;
  updatedAt: string;
};

export const EXPENSE_CATEGORIES = [
  "Maintenance / Repairs",
  "Housekeeping",
  "Utilities",
  "Supplies",
  "Staff",
  "Other",
] as const;
export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];

/** Money spent on the property. roomId null means the whole property. */
export type Expense = {
  id: string;
  date: string;
  category: ExpenseCategory;
  roomId: string | null;
  amount: number;
  paidTo: string;
  method: PaymentMethod;
  note: string;
  createdAt: string;
  updatedAt: string;
};

/** A staff-raised request for Wi-Fi for one occupied room. Guest names/phones are a snapshot. */
export type WifiRequest = {
  id: string;
  bookingId: string;
  roomId: string;
  roomName: string;
  guests: { name: string; phone: string }[];
  guestDetailsIncomplete: boolean;
  status: "pending" | "provided" | "cancelled";
  requestedAt: string;
  updatedAt: string;
  providedAt: string | null;
};

export type LaundryItem = { name: string; quantity: number };

/** A laundry pickup recorded on the public /laundary page and billed by the owner. */
export type LaundryOrder = {
  id: string;
  reference: string;
  roomId: string;
  roomName: string;
  guestName: string;
  phone: string;
  items: LaundryItem[];
  note: string;
  bookingId: string | null;
  matched: boolean;
  status: "new" | "in-progress" | "completed" | "cancelled";
  billAmount: number | null;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
};

/** An owner-created informational calendar event. It never blocks rooms or changes prices. */
export type CalendarEvent = {
  id: string;
  title: string;
  /** Inclusive first date, YYYY-MM-DD. */
  startDate: string;
  /** Inclusive last date, YYYY-MM-DD. Same as startDate for a single-day event. */
  endDate: string;
  location: string;
  note: string;
  createdAt: string;
  updatedAt: string;
};

/** Owner-editable footer details for the confirmed-booking WhatsApp message. */
export type ConfirmationMessageSettings = {
  id: "confirmationMessage";
  staffNumber1: string;
  staffNumber2: string;
  googleLocationUrl: string;
  instagramUrl: string;
  updatedAt: string;
};
