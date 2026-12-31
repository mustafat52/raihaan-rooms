"use server";

import { revalidatePath, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { destroySession, requireAdmin } from "@/lib/auth";
import { getBlocksEndingFrom, getBookingsEndingFrom, getPayments, getRooms } from "@/lib/data";
import { findConflicts, type Conflict } from "@/lib/availability";
import { ROOMS } from "@/lib/rooms";
import { addDays, datePart, diffDays, fmtDT, fmtTime, isValidDate, isValidDT, newId, nowIST, timePart, todayIST } from "@/lib/time";
import { withSerial } from "@/lib/serial";
import { deleteIdPhoto } from "@/lib/id-storage";
import {
  EXPENSE_CATEGORIES,
  PAYMENT_METHODS,
  type Block,
  type Booking,
  type CalendarEvent,
  type ConfirmationMessageSettings,
  type BookingStatus,
  type Expense,
  type Payment,
  type PaymentMethod,
  type RateRule,
  type RoomEdits,
  type RoomSetting,
  type LaundryOrder,
  type Stay,
  type WifiRequest,
} from "@/lib/types";
import { bookingTotal, receivedFor } from "@/lib/payments";
import {
  archiveCancellation,
  validateCancellationInput,
  validateRefundUpdate,
  type CancellationInput,
  type RefundUpdateInput,
} from "@/lib/cancellation";
import { validateCalendarEvent, type CalendarEventInput } from "@/lib/calendar-events";
import {
  validateConfirmationMessageSettings,
  type ConfirmationMessageSettingsInput,
} from "@/lib/confirmation-message";
import { deletePhoto, isAllowedPhoto, isUploaded, savePhoto, sniff } from "@/lib/storage";
import {
  addStayIdPhoto,
  removeStayGuest,
  removeStayIdPhoto,
  saveStayGuest,
  saveStayNote,
  setStayArrival,
  setStayDeparture,
  type GuestInput,
  type StayResult,
} from "@/lib/stay-service";

export type { GuestInput, StayResult };
export type { CalendarEventInput };
export type { ConfirmationMessageSettingsInput };
export type { CancellationInput, RefundUpdateInput };

export type Result = { ok: true; id?: string } | { ok: false; error: string };

const roomName = (id: string) => ROOMS.find((r) => r.id === id)?.name ?? id;
const text = (v: unknown, max: number) => String(v ?? "").trim().slice(0, max);
const num = (v: unknown, min: number, max: number) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : min;
};
// Prices and availability are shown on the public site too, so refresh it as
// well as both apps. Narrower than revalidating the whole site layout.
const refresh = () => {
  updateTag("public");
  revalidatePath("/admin", "layout");
  revalidatePath("/staff", "layout");
};

function conflictText(roomId: string, c: Conflict) {
  if (c.reason === "buffer" && c.earliestArrival) {
    return `${roomName(roomId)} needs 2 hours for housekeeping after checkout; earliest arrival is ${fmtTime(timePart(c.earliestArrival))} on ${fmtDT(c.earliestArrival).split(",")[0]}.`;
  }
  if (c.reason === "buffer" && c.latestCheckout) {
    return `${roomName(roomId)} needs 2 hours for housekeeping before the next arrival; latest checkout is ${fmtTime(timePart(c.latestCheckout))} on ${fmtDT(c.latestCheckout).split(",")[0]}.`;
  }
  const who = c.kind === "booking" ? `booked by ${c.label}` : `locked (${c.label})`;
  return `${roomName(roomId)} is already ${who} from ${fmtDT(c.start)} to ${fmtDT(c.end)}.`;
}

// ---------- sign out ----------
// Sign-in itself lives on the single /login page (app/login/actions.ts);
// the password decides whether it opens admin or staff.

export async function logout() {
  await destroySession();
  redirect("/login");
}

// ---------- bookings ----------

export type BookingInput = {
  id?: string;
  status: BookingStatus;
  name: string;
  phone: string;
  its: string;
  city: string;
  rooms: { roomId: string; amount: number | null }[];
  start: string;
  end: string;
  adults: number;
  children: number;
  advance: number;
  notes: string;
};

export async function saveBooking(input: BookingInput): Promise<Result> {
  // One booking save at a time, so two confirms cannot both slip past the
  // clash check before either is stored.
  return withSerial("bookings", () => saveBookingInner(input));
}

async function saveBookingInner(input: BookingInput): Promise<Result> {
  await requireAdmin();

  const name = text(input.name, 80);
  if (name.length < 2) return { ok: false, error: "Enter the guest's name." };
  if (!["pending", "confirmed", "cancelled"].includes(input.status)) return { ok: false, error: "Choose a status." };
  if (!isValidDT(input.start) || !isValidDT(input.end)) return { ok: false, error: "Choose real check-in and check-out dates and times." };
  if (input.end <= input.start) return { ok: false, error: "Check-out must be after check-in." };
  if (diffDays(datePart(input.start), datePart(input.end)) > 180) {
    return { ok: false, error: "That stay is longer than 180 nights. Split it into two bookings." };
  }
  const phoneDigits = text(input.phone, 25).replace(/\D/g, "");
  if (phoneDigits && (phoneDigits.length < 10 || phoneDigits.length > 15)) {
    return { ok: false, error: "Check the WhatsApp number — it should have 10 to 15 digits." };
  }
  const its = text(input.its, 12).replace(/\s/g, "");
  if (its && !/^\d{8}$/.test(its)) return { ok: false, error: "An ITS number has 8 digits, or leave it empty." };

  const seen = new Set<string>();
  const rooms = (Array.isArray(input.rooms) ? input.rooms : [])
    .filter((r) => r && ROOMS.some((x) => x.id === r.roomId) && !seen.has(r.roomId) && seen.add(r.roomId))
    .map((r) => ({
      roomId: r.roomId,
      // Whole rupees only, so totals, balances and messages always tie out.
      amount: r.amount == null || !Number.isFinite(Number(r.amount)) ? null : Math.round(num(r.amount, 0, 10_000_000)),
    }));
  // A daytime enquiry arrives with no room. The owner picks one when confirming.
  if (rooms.length === 0 && input.status === "confirmed") return { ok: false, error: "Choose a room to confirm this booking." };

  const existing = input.id ? await db.get<Booking>("bookings", input.id) : null;
  if (input.id && !existing) return { ok: false, error: "This booking no longer exists." };
  // Cancelling always goes through the cancel dialog (reason, charge, refund),
  // never a silent status flip. Editing an already-cancelled booking is fine.
  if (input.status === "cancelled" && existing?.status !== "cancelled") {
    return { ok: false, error: "Use Cancel booking so the reason, charge and refund are recorded." };
  }
  // While cancelled, rooms/dates/amounts are part of the frozen cancellation
  // record the guest was told about; only contact details may be corrected.
  if (existing?.status === "cancelled" && input.status === "cancelled") {
    const sameRooms = JSON.stringify(rooms) === JSON.stringify(existing.rooms);
    if (!sameRooms || input.start !== existing.start || input.end !== existing.end) {
      return { ok: false, error: "A cancelled booking's room, dates and amount are frozen in its cancellation record. Re-confirm it first if they must change." };
    }
  }
  // Money already received must not be stranded on a pending request:
  // payments can only be recorded for confirmed bookings.
  if (existing && existing.status !== "pending" && input.status === "pending") {
    const payments = await getPayments([{ field: "bookingId", eq: existing.id }]);
    if (payments.length > 0 || (existing.advance || 0) > 0) {
      return { ok: false, error: "Money has already been received for this booking, so it cannot go back to pending. Cancel it instead so the refund is recorded." };
    }
  }

  if (input.status === "confirmed") {
    // A room switched off cannot take a new confirmed booking. A room already
    // on this confirmed booking may stay, so switching a room off does not
    // break edits to a stay already in it.
    const activeById = new Map((await getRooms()).map((r) => [r.id, r.active]));
    const alreadyOnBooking = new Set(existing?.status === "confirmed" ? existing.rooms.map((r) => r.roomId) : []);
    for (const r of rooms) {
      if (!activeById.get(r.roomId) && !alreadyOnBooking.has(r.roomId)) {
        return { ok: false, error: `${roomName(r.roomId)} is switched off. Switch it on in Rooms before confirming a booking in it.` };
      }
    }
    const [bookings, blocks] = await Promise.all([
      getBookingsEndingFrom(addDays(datePart(input.start), -1)),
      getBlocksEndingFrom(addDays(datePart(input.start), -1)),
    ]);
    for (const r of rooms) {
      const hit = findConflicts(r.roomId, { start: input.start, end: input.end }, bookings, blocks, existing?.id)[0];
      if (hit) return { ok: false, error: conflictText(r.roomId, hit) };
    }
  }

  const pricedTotal = rooms.reduce((sum, r) => sum + (r.amount ?? 0), 0);
  const allPriced = rooms.length > 0 && rooms.every((r) => r.amount != null);
  // Once payment entries exist, money received is managed in Payments. The
  // booking form then shows the received total read-only, and any advance
  // value it sends is ignored so nothing can be counted twice.
  const existingPayments = existing ? await getPayments([{ field: "bookingId", eq: existing.id }]) : [];
  // While cancelled, the advance is part of the frozen cancellation snapshot.
  const advance =
    existing?.status === "cancelled" && input.status === "cancelled"
      ? existing.advance
      : existingPayments.length > 0
        ? (existing?.advance ?? 0)
        : Math.round(num(input.advance, 0, 10_000_000));
  const alreadyReceived = existing ? receivedFor({ ...existing, advance }, existingPayments) : advance;
  if (allPriced && alreadyReceived > pricedTotal) {
    return {
      ok: false,
      error: existingPayments.length > 0
        ? "The room total is now less than the money already received. Correct the payment entries in Payments first."
        : "The advance is more than the booking total. Check the amounts.",
    };
  }

  const now = new Date().toISOString();
  // Leaving the cancelled state archives the cancellation instead of losing it.
  const archived =
    existing?.status === "cancelled" && input.status !== "cancelled" ? archiveCancellation(existing) : null;
  const booking: Booking = {
    id: existing?.id ?? newId(),
    status: input.status,
    source: existing?.source ?? "manual",
    // Simple-form metadata survives owner edits/allotment.
    approxArrival: existing?.approxArrival,
    approxLeaving: existing?.approxLeaving,
    needs: existing?.needs,
    name,
    phone: text(input.phone, 25),
    its,
    city: text(input.city, 60),
    rooms,
    start: input.start,
    end: input.end,
    adults: Math.round(num(input.adults, 1, 50)),
    children: Math.round(num(input.children, 0, 50)),
    advance,
    notes: text(input.notes, 600),
    cancellation: archived ? null : (existing?.cancellation ?? null),
    cancellationHistory: archived ? archived.cancellationHistory : existing?.cancellationHistory,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  };
  await db.put("bookings", booking.id, booking);
  refresh();
  return { ok: true, id: booking.id };
}

export async function setBookingStatus(id: string, status: BookingStatus): Promise<Result> {
  return withSerial("bookings", () => setBookingStatusInner(id, status));
}

async function setBookingStatusInner(id: string, status: BookingStatus): Promise<Result> {
  await requireAdmin();
  if (!["pending", "confirmed", "cancelled"].includes(status)) return { ok: false, error: "Choose a status." };
  const b = await db.get<Booking>("bookings", id);
  if (!b) return { ok: false, error: "This booking no longer exists." };
  if (status === "cancelled") {
    return { ok: false, error: "Use Cancel booking so the reason, charge and refund are recorded." };
  }
  if (status === "confirmed" && b.rooms.length === 0) {
    return { ok: false, error: "Allot a room first, then confirm. Open the booking to pick one." };
  }
  if (b.status !== "pending" && status === "pending") {
    const payments = await getPayments([{ field: "bookingId", eq: b.id }]);
    if (payments.length > 0 || (b.advance || 0) > 0) {
      return { ok: false, error: "Money has already been received for this booking, so it cannot go back to pending. Cancel it instead so the refund is recorded." };
    }
  }
  if (status === "confirmed" && b.status !== "confirmed") {
    const activeById = new Map((await getRooms()).map((r) => [r.id, r.active]));
    for (const r of b.rooms) {
      if (!activeById.get(r.roomId)) {
        return { ok: false, error: `${roomName(r.roomId)} is switched off. Switch it on in Rooms before confirming a booking in it.` };
      }
    }
    const payments = await getPayments([{ field: "bookingId", eq: b.id }]);
    const total = bookingTotal(b);
    if (total != null && receivedFor(b, payments) > total) {
      return { ok: false, error: "The money already received is more than the room total. Correct the amount or the payment entries first." };
    }
  }
  if (status === "confirmed") {
    const [bookings, blocks] = await Promise.all([
      getBookingsEndingFrom(addDays(datePart(b.start), -1)),
      getBlocksEndingFrom(addDays(datePart(b.start), -1)),
    ]);
    for (const r of b.rooms) {
      const hit = findConflicts(r.roomId, b, bookings, blocks, b.id)[0];
      if (hit) return { ok: false, error: conflictText(r.roomId, hit) };
    }
  }
  const base = b.status === "cancelled" ? archiveCancellation(b) : b;
  await db.put("bookings", id, { ...base, status, updatedAt: new Date().toISOString() });
  refresh();
  return { ok: true, id };
}

/**
 * Cancel a whole booking with reason, charge and refund tracking. The room
 * is freed immediately because only confirmed bookings block availability.
 */
export async function cancelBooking(id: string, input: CancellationInput): Promise<Result> {
  return withSerial("bookings", async () => {
    await requireAdmin();
    const b = await db.get<Booking>("bookings", text(id, 40));
    if (!b) return { ok: false, error: "This booking no longer exists." };
    if (b.status === "cancelled") return { ok: false, error: "This booking is already cancelled." };

    const [payments, stay] = await Promise.all([
      getPayments([{ field: "bookingId", eq: b.id }]),
      db.get<Stay>("stays", b.id),
    ]);
    const received = receivedFor(b, payments);
    const checked = validateCancellationInput(input, received, todayIST());
    if (!checked.ok) return checked;

    const arrived = Boolean(stay?.arrivedAt && !stay?.departedAt);
    if (arrived && !checked.value.arrivedOverride) {
      return {
        ok: false,
        error: "The guest has already arrived. For an early checkout, edit the departure instead — or tick the override to cancel the whole booking.",
      };
    }

    const now = new Date().toISOString();
    const booking: Booking = {
      ...b,
      status: "cancelled",
      cancellation: {
        cancelledAt: nowIST().dt,
        previousStatus: b.status,
        reason: checked.value.reason,
        note: checked.value.note,
        totalSnapshot: bookingTotal(b),
        receivedSnapshot: received,
        charge: checked.value.charge,
        refundAmount: checked.value.refundAmount,
        refundStatus: checked.value.refundStatus,
        refundMethod: checked.value.refundMethod,
        refundDate: checked.value.refundDate,
        refundReference: checked.value.refundReference,
        includeReasonInMessage: checked.value.includeReasonInMessage,
        arrivedOverride: arrived && checked.value.arrivedOverride,
        recordCorrection: Boolean(stay?.departedAt),
      },
      updatedAt: now,
    };
    await db.put("bookings", b.id, booking);
    refresh();
    return { ok: true, id: b.id };
  });
}

/**
 * Mark a cancellation refund paid later, or correct it back to pending.
 * Targets the active cancellation, or the latest archived one still pending
 * (for example when the booking was re-confirmed before the refund was paid).
 */
export async function updateCancellationRefund(id: string, input: RefundUpdateInput): Promise<Result> {
  return withSerial("bookings", async () => {
    await requireAdmin();
    const b = await db.get<Booking>("bookings", text(id, 40));
    if (!b) return { ok: false, error: "This booking no longer exists." };

    const history = [...(b.cancellationHistory ?? [])];
    // A pending refund is paid first, wherever it sits: the active
    // cancellation, or an archived one from before a re-confirmation. Only
    // when nothing is pending does this correct the latest settled refund.
    let target = b.cancellation ?? null;
    let historyIndex = -1;
    const pendingHistory = history.map((c, i) => ({ c, i })).filter(({ c }) => c.refundStatus === "pending" && c.refundAmount > 0).pop();
    if (target?.refundStatus === "pending" && target.refundAmount > 0) {
      // active pending wins
    } else if (pendingHistory) {
      historyIndex = pendingHistory.i;
      target = pendingHistory.c;
    } else if (!target || target.refundAmount <= 0) {
      historyIndex = history.map((c, i) => ({ c, i })).filter(({ c }) => c.refundAmount > 0).pop()?.i ?? -1;
      target = historyIndex >= 0 ? history[historyIndex] : null;
    }
    if (!target) return { ok: false, error: "There is no cancellation refund to update on this booking." };

    const checked = validateRefundUpdate(input, target.refundAmount, todayIST());
    if (!checked.ok) return checked;
    const next = { ...target, ...checked.value };

    const booking: Booking =
      historyIndex >= 0
        ? { ...b, cancellationHistory: history.map((c, i) => (i === historyIndex ? next : c)), updatedAt: new Date().toISOString() }
        : { ...b, cancellation: next, updatedAt: new Date().toISOString() };
    await db.put("bookings", b.id, booking);
    refresh();
    return { ok: true, id: b.id };
  });
}

export async function deleteBooking(id: string): Promise<Result> {
  return withSerial("bookings", () => deleteBookingInner(id));
}

async function deleteBookingInner(id: string): Promise<Result> {
  await requireAdmin();
  const booking = await db.get<Booking>("bookings", id);
  const pendingRefund = [booking?.cancellation, ...(booking?.cancellationHistory ?? [])]
    .some((c) => c?.refundStatus === "pending" && c.refundAmount > 0);
  if (pendingRefund) {
    return { ok: false, error: "This booking has a refund still pending. Mark the refund paid in Payments before deleting it, so the money record is not lost." };
  }
  // Remove the staff record and its private ID photos too, so deleting a
  // booking does not leave guest ID images behind forever.
  const stay = await db.get<Stay>("stays", id);
  for (const g of stay?.guests ?? []) {
    for (const k of g.idPhotos) await deleteIdPhoto(k);
  }
  if (stay) await db.del("stays", id);
  for (const payment of await getPayments([{ field: "bookingId", eq: id }])) {
    await db.del("payments", payment.id);
  }
  for (const request of await db.list<WifiRequest>("wifiRequests", [{ field: "bookingId", eq: id }])) {
    await db.del("wifiRequests", request.id);
  }
  for (const order of await db.list<LaundryOrder>("laundryOrders", [{ field: "bookingId", eq: id }])) {
    await db.put("laundryOrders", order.id, { ...order, bookingId: null, matched: false });
  }
  await db.del("bookings", id);
  refresh();
  return { ok: true };
}

// ---------- locks ----------

export async function saveBlock(input: { roomIds: string[]; start: string; end: string; reason: string }): Promise<Result> {
  return withSerial("bookings", () => saveBlockInner(input));
}

async function saveBlockInner(input: { roomIds: string[]; start: string; end: string; reason: string }): Promise<Result> {
  await requireAdmin();
  const roomIds = [...new Set(Array.isArray(input.roomIds) ? input.roomIds : [])].filter((id) => ROOMS.some((r) => r.id === id));
  if (roomIds.length === 0) return { ok: false, error: "Choose at least one room to lock." };
  if (!isValidDT(input.start) || !isValidDT(input.end)) return { ok: false, error: "Choose real dates and times to lock." };
  if (input.end <= input.start) return { ok: false, error: "The end must be after the start." };

  const [bookings, blocks] = await Promise.all([
    getBookingsEndingFrom(addDays(datePart(input.start), -1)),
    getBlocksEndingFrom(addDays(datePart(input.start), -1)),
  ]);
  for (const id of roomIds) {
    const hit = findConflicts(id, input, bookings, [], undefined, { housekeepingBuffer: false })[0];
    if (hit) return { ok: false, error: `${conflictText(id, hit)} Cancel or move that booking first.` };
    const lockHit = findConflicts(id, input, [], blocks)[0];
    if (lockHit) return { ok: false, error: `${roomName(id)} is already locked for those dates (${lockHit.label}).` };
  }
  const block: Block = {
    id: newId(),
    roomIds,
    start: input.start,
    end: input.end,
    reason: text(input.reason, 80) || "Locked",
    createdAt: new Date().toISOString(),
  };
  await db.put("blocks", block.id, block);
  refresh();
  return { ok: true, id: block.id };
}

export async function deleteBlock(id: string): Promise<Result> {
  await requireAdmin();
  await db.del("blocks", id);
  refresh();
  return { ok: true };
}

// ---------- rooms and rates ----------

export async function saveRoom(roomId: string, patch: { baseRate?: number | null; active?: boolean }): Promise<Result> {
  await requireAdmin();
  if (!ROOMS.some((r) => r.id === roomId)) return { ok: false, error: "Unknown room." };
  const cur = (await db.get<RoomSetting>("rooms", roomId)) ?? {
    id: roomId,
    baseRate: ROOMS.find((r) => r.id === roomId)?.rate ?? null,
    active: true,
  };
  const next: RoomSetting = { ...cur };
  if ("baseRate" in patch) {
    if (patch.baseRate == null) next.baseRate = null;
    else if (!Number.isFinite(Number(patch.baseRate)) || Number(patch.baseRate) <= 0) {
      return { ok: false, error: "Enter a price above zero." };
    } else next.baseRate = Math.round(num(patch.baseRate, 1, 1_000_000));
  }
  if (typeof patch.active === "boolean") next.active = patch.active;
  await db.put("rooms", roomId, next);
  refresh();
  return { ok: true };
}

// ---------- room details and photos ----------

const CATEGORIES = ["Single", "Double", "Couple", "Family", "Apartment"] as const;
const MAX_PHOTOS = 30;
const MAX_BYTES = 4 * 1024 * 1024;

export type RoomDetailsInput = {
  name: string;
  typeLabel: string;
  category: string;
  floor: string;
  sleeps: number;
  beds: string;
  bathroom: string;
  kitchen: boolean;
  ac: boolean;
  tv: boolean;
  amenities: string[];
  description: string;
  baseRate: number | null;
  active: boolean;
};

async function roomState(roomId: string) {
  const base = ROOMS.find((r) => r.id === roomId);
  if (!base) return null;
  const setting = (await db.get<RoomSetting>("rooms", roomId)) ?? { id: roomId, baseRate: base.rate, active: true };
  return { base, setting, images: setting.edits?.images ?? base.images };
}

export async function saveRoomDetails(roomId: string, input: RoomDetailsInput): Promise<Result> {
  await requireAdmin();
  const st = await roomState(roomId);
  if (!st) return { ok: false, error: "Unknown room." };
  const name = text(input.name, 60);
  if (!name) return { ok: false, error: "Give the room a name, for example Room 303." };
  const category = CATEGORIES.find((c) => c === input.category);
  if (!category) return { ok: false, error: "Choose a room kind." };
  let baseRate: number | null = null;
  if (input.baseRate != null && String(input.baseRate) !== "") {
    const n = Number(input.baseRate);
    if (!Number.isFinite(n) || n <= 0) return { ok: false, error: "Enter a price above zero, or leave it empty." };
    baseRate = Math.round(num(n, 1, 1_000_000));
  }
  const edits: RoomEdits = {
    ...(st.setting.edits ?? {}),
    name,
    typeLabel: text(input.typeLabel, 60) || name,
    category,
    floor: text(input.floor, 40),
    sleeps: Math.round(num(input.sleeps, 1, 30)),
    beds: text(input.beds, 80),
    bathroom: text(input.bathroom, 60),
    kitchen: !!input.kitchen,
    ac: !!input.ac,
    tv: !!input.tv,
    amenities: input.amenities.map((a) => text(a, 60)).filter(Boolean).slice(0, 30),
    description: text(input.description, 600),
  };
  await db.put<RoomSetting>("rooms", roomId, { ...st.setting, baseRate, active: !!input.active, edits });
  refresh();
  return { ok: true };
}

export type PhotoResult = { ok: true; images: string[] } | { ok: false; error: string };

async function putImages(roomId: string, st: NonNullable<Awaited<ReturnType<typeof roomState>>>, images: string[]) {
  await db.put<RoomSetting>("rooms", roomId, { ...st.setting, edits: { ...(st.setting.edits ?? {}), images } });
  refresh();
}

/** Adds one uploaded photo to the end of the room's photos. The page sends photos one at a time. */
export async function addRoomPhoto(roomId: string, form: FormData): Promise<PhotoResult> {
  await requireAdmin();
  const st = await roomState(roomId);
  if (!st) return { ok: false, error: "Unknown room." };
  if (st.images.length >= MAX_PHOTOS) return { ok: false, error: `A room can have up to ${MAX_PHOTOS} photos.` };
  const file = form.get("photo");
  if (!(file instanceof File) || file.size === 0) return { ok: false, error: "Choose a photo to add." };
  if (file.size > MAX_BYTES) return { ok: false, error: "That photo is too large. Try a smaller one." };
  const bytes = Buffer.from(await file.arrayBuffer());
  const ext = sniff(bytes);
  if (!ext) return { ok: false, error: "Only JPG, PNG or WebP photos can be added." };
  let url: string;
  try {
    url = await savePhoto(roomId, bytes, ext);
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Could not save the photo." };
  }
  const images = [...st.images, url];
  await putImages(roomId, st, images);
  return { ok: true, images };
}

/** Saves the photo list as it is shown: order, cover (first photo) and deletions. */
export async function setRoomPhotos(roomId: string, urls: string[]): Promise<PhotoResult> {
  await requireAdmin();
  const st = await roomState(roomId);
  if (!st) return { ok: false, error: "Unknown room." };
  const images = [...new Set(urls)].slice(0, MAX_PHOTOS);
  if (!images.every(isAllowedPhoto)) return { ok: false, error: "One of the photos is not valid. Reload the page and try again." };
  await putImages(roomId, st, images);
  for (const gone of st.images.filter((u) => !images.includes(u) && isUploaded(u))) await deletePhoto(gone);
  return { ok: true, images };
}

export type RuleInput = Omit<RateRule, "id" | "createdAt"> & { id?: string };

export async function saveRule(input: RuleInput): Promise<Result> {
  await requireAdmin();
  const name = text(input.name, 60);
  if (!name) return { ok: false, error: "Give this price a name, for example Weekend." };
  if (!["weekday", "dates", "hijri"].includes(input.kind)) return { ok: false, error: "Choose when it applies." };
  if (input.kind === "weekday" && (!Array.isArray(input.weekdays) || input.weekdays.length === 0)) return { ok: false, error: "Choose at least one day of the week." };
  if (input.kind === "dates" && (!isValidDate(input.from) || !isValidDate(input.to) || input.to < input.from)) {
    return { ok: false, error: "Choose a real first and last date." };
  }
  if (input.kind === "weekday" && (input.weekdays ?? []).some((d) => !Number.isInteger(d) || d < 0 || d > 6)) {
    return { ok: false, error: "Choose days of the week." };
  }
  const value = Number(input.value);
  if (!Number.isFinite(value)) return { ok: false, error: "Enter the price or the percentage." };
  if (input.mode !== "set" && input.mode !== "percent") return { ok: false, error: "Choose a fixed price or a percentage." };
  if (input.mode === "set" && (value <= 0 || value > 1_000_000)) return { ok: false, error: "Enter a price above zero." };
  if (input.mode === "percent" && (value < -90 || value > 500)) return { ok: false, error: "Enter a percentage between -90 and 500." };

  const existing = input.id ? await db.get<RateRule>("rules", input.id) : null;
  const rule: RateRule = {
    id: existing?.id ?? newId(),
    name,
    kind: input.kind,
    weekdays: [...new Set((Array.isArray(input.weekdays) ? input.weekdays : []).filter((d) => d >= 0 && d <= 6))],
    from: input.from,
    to: input.to,
    hMonthFrom: num(input.hMonthFrom, 1, 12),
    hDayFrom: num(input.hDayFrom, 1, 30),
    hMonthTo: num(input.hMonthTo, 1, 12),
    hDayTo: num(input.hDayTo, 1, 30),
    roomIds: (Array.isArray(input.roomIds) ? input.roomIds : []).filter((id) => ROOMS.some((r) => r.id === id)),
    mode: input.mode === "percent" ? "percent" : "set",
    value: input.mode === "set" ? Math.round(value) : value,
    createdAt: existing?.createdAt ?? new Date().toISOString(),
  };
  await db.put("rules", rule.id, rule);
  refresh();
  return { ok: true, id: rule.id };
}

export async function deleteRule(id: string): Promise<Result> {
  await requireAdmin();
  await db.del("rules", id);
  refresh();
  return { ok: true };
}

// ---------- payments ----------

export type PaymentInput = {
  id?: string;
  bookingId: string;
  amount: number;
  date: string;
  method: string;
  note: string;
};

const moneyAmount = (v: unknown) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) && n > 0 && n <= 10_000_000 ? n : null;
};

export async function savePayment(input: PaymentInput): Promise<Result> {
  return withSerial("bookings", () => savePaymentInner(input));
}

async function savePaymentInner(input: PaymentInput): Promise<Result> {
  await requireAdmin();
  const booking = await db.get<Booking>("bookings", text(input.bookingId, 40));
  if (!booking) return { ok: false, error: "This booking no longer exists." };
  if (booking.status === "cancelled") {
    return { ok: false, error: "Payments on a cancelled booking are locked to the cancellation record. Update the refund status instead." };
  }
  if (booking.status !== "confirmed") return { ok: false, error: "Payments can be recorded only for a confirmed booking." };

  const amount = moneyAmount(input.amount);
  if (amount == null) return { ok: false, error: "Enter an amount above zero." };
  const date = text(input.date, 10);
  if (!isValidDate(date)) return { ok: false, error: "Choose the date the payment was received." };
  if (date > addDays(todayIST(), 1)) return { ok: false, error: "The payment date cannot be in the future." };
  const method = PAYMENT_METHODS.find((m) => m === input.method) as PaymentMethod | undefined;
  if (!method) return { ok: false, error: "Choose how the payment was received." };

  const total = bookingTotal(booking);
  if (total == null) {
    return { ok: false, error: "Set the room amount on the booking first, then record the payment." };
  }

  let payments = await getPayments([{ field: "bookingId", eq: booking.id }]);
  const existing = input.id ? payments.find((p) => p.id === input.id) : undefined;
  if (input.id && !existing) return { ok: false, error: "This payment entry no longer exists." };

  // Check the balance before writing anything, so a rejected payment
  // leaves the records exactly as they were.
  const receivedWithoutThis = Math.max(0, booking.advance || 0) +
    payments.filter((p) => p.id !== existing?.id).reduce((sum, p) => sum + p.amount, 0);
  if (receivedWithoutThis + amount > total) {
    const left = Math.max(0, total - receivedWithoutThis);
    return {
      ok: false,
      error: left > 0
        ? `That is more than the balance. Only ₹${left.toLocaleString("en-IN")} is left to receive.`
        : "This booking is already fully paid.",
    };
  }

  // Convert a legacy advance into a normal, editable payment entry the first
  // time money is managed here, then clear it from the booking so the same
  // rupees are never counted twice.
  let advance = Math.max(0, booking.advance || 0);
  if (advance > 0) {
    const legacy: Payment = {
      id: newId(),
      bookingId: booking.id,
      amount: advance,
      date: isValidDate(datePart(booking.createdAt)) ? datePart(booking.createdAt) : todayIST(),
      method: "Other",
      note: "Advance recorded on the booking before the Payments section",
      createdAt: booking.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    await db.put("payments", legacy.id, legacy);
    payments = [legacy, ...payments];
    advance = 0;
    await db.put("bookings", booking.id, { ...booking, advance: 0, updatedAt: new Date().toISOString() });
  }

  const now = new Date().toISOString();
  const payment: Payment = {
    id: existing?.id ?? newId(),
    bookingId: booking.id,
    amount,
    date,
    method,
    note: text(input.note, 200),
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  };
  await db.put("payments", payment.id, payment);
  refresh();
  return { ok: true, id: payment.id };
}

export async function deletePayment(id: string): Promise<Result> {
  return withSerial("bookings", async () => {
    await requireAdmin();
    const payment = await db.get<Payment>("payments", text(id, 40));
    if (!payment) return { ok: false, error: "This payment entry no longer exists." };
    const booking = await db.get<Booking>("bookings", payment.bookingId);
    if (booking?.status === "cancelled") {
      return {
        ok: false,
        error: "Payments on a cancelled booking are locked to the cancellation record. Update the refund status instead.",
      };
    }
    await db.del("payments", payment.id);
    refresh();
    return { ok: true };
  });
}

// ---------- expenses ----------

export type ExpenseInput = {
  id?: string;
  date: string;
  category: string;
  roomId: string | null;
  amount: number;
  paidTo: string;
  method: string;
  note: string;
};

export async function saveExpense(input: ExpenseInput): Promise<Result> {
  return withSerial("expenses", () => saveExpenseInner(input));
}

async function saveExpenseInner(input: ExpenseInput): Promise<Result> {
  await requireAdmin();
  const amount = moneyAmount(input.amount);
  if (amount == null) return { ok: false, error: "Enter an amount above zero." };
  const date = text(input.date, 10);
  if (!isValidDate(date)) return { ok: false, error: "Choose the date of the expense." };
  if (date > addDays(todayIST(), 1)) return { ok: false, error: "The expense date cannot be in the future." };
  const category = EXPENSE_CATEGORIES.find((c) => c === input.category);
  if (!category) return { ok: false, error: "Choose what the expense was for." };
  const method = PAYMENT_METHODS.find((m) => m === input.method) as PaymentMethod | undefined;
  if (!method) return { ok: false, error: "Choose how it was paid." };
  const roomId = input.roomId ? text(input.roomId, 40) : null;
  if (roomId && !ROOMS.some((r) => r.id === roomId)) return { ok: false, error: "Choose a room, or Whole property." };

  const existing = input.id ? await db.get<Expense>("expenses", text(input.id, 40)) : null;
  if (input.id && !existing) return { ok: false, error: "This expense no longer exists." };
  const now = new Date().toISOString();
  const expense: Expense = {
    id: existing?.id ?? newId(),
    date,
    category,
    roomId,
    amount,
    paidTo: text(input.paidTo, 80),
    method,
    note: text(input.note, 300),
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  };
  await db.put("expenses", expense.id, expense);
  refresh();
  return { ok: true, id: expense.id };
}

export async function deleteExpense(id: string): Promise<Result> {
  return withSerial("expenses", async () => {
    await requireAdmin();
    const expense = await db.get<Expense>("expenses", text(id, 40));
    if (!expense) return { ok: false, error: "This expense no longer exists." };
    await db.del("expenses", expense.id);
    refresh();
    return { ok: true };
  });
}


// ---------- arrival guest record (same module as staff) ----------

export async function adminSetArrival(bookingId: string, at: string | null) {
  return withSerial(`stay:${bookingId}`, async () => { await requireAdmin(); return setStayArrival("admin", bookingId, at); });
}
export async function adminSetDeparture(bookingId: string, at: string | null) {
  return withSerial(`stay:${bookingId}`, async () => { await requireAdmin(); return setStayDeparture("admin", bookingId, at); });
}
export async function adminSaveStayNote(bookingId: string, note: string) {
  return withSerial(`stay:${bookingId}`, async () => { await requireAdmin(); return saveStayNote("admin", bookingId, note); });
}
export async function adminSaveGuest(bookingId: string, input: GuestInput) {
  return withSerial(`stay:${bookingId}`, async () => { await requireAdmin(); return saveStayGuest("admin", bookingId, input); });
}
export async function adminRemoveGuest(bookingId: string, guestId: string) {
  return withSerial(`stay:${bookingId}`, async () => { await requireAdmin(); return removeStayGuest("admin", bookingId, guestId); });
}
export async function adminAddIdPhoto(bookingId: string, guestId: string, form: FormData) {
  return withSerial(`stay:${bookingId}`, async () => { await requireAdmin(); return addStayIdPhoto("admin", bookingId, guestId, form); });
}
export async function adminRemoveIdPhoto(bookingId: string, guestId: string, key: string) {
  return withSerial(`stay:${bookingId}`, async () => { await requireAdmin(); return removeStayIdPhoto("admin", bookingId, guestId, key); });
}

// ---------- Wi-Fi requests ----------

export async function setWifiStatus(id: string, status: WifiRequest["status"]): Promise<Result> {
  return withSerial(`wifi-request:${id}`, async () => {
    await requireAdmin();
    if (!["pending", "provided", "cancelled"].includes(status)) return { ok: false, error: "Choose a status." };
    const request = await db.get<WifiRequest>("wifiRequests", text(id, 40));
    if (!request) return { ok: false, error: "This Wi-Fi request no longer exists." };
    const now = nowIST().dt;
    await db.put("wifiRequests", request.id, {
      ...request,
      status,
      updatedAt: now,
      providedAt: status === "provided" ? now : status === "pending" ? null : request.providedAt,
    });
    refresh();
    return { ok: true, id: request.id };
  });
}

// ---------- laundry ----------

export type LaundryUpdate = {
  id: string;
  billAmount: number | null;
  status: LaundryOrder["status"];
};

export async function updateLaundryOrder(input: LaundryUpdate): Promise<Result> {
  return withSerial(`laundry:${input.id}`, async () => {
    await requireAdmin();
    if (!["new", "in-progress", "completed", "cancelled"].includes(input.status)) {
      return { ok: false, error: "Choose a status." };
    }
    const order = await db.get<LaundryOrder>("laundryOrders", text(input.id, 40));
    if (!order) return { ok: false, error: "This laundry entry no longer exists." };
    let billAmount: number | null = null;
    if (input.billAmount != null && String(input.billAmount) !== "") {
      const n = Math.round(Number(input.billAmount));
      if (!Number.isFinite(n) || n <= 0 || n > 1_000_000) return { ok: false, error: "Enter a bill amount above zero." };
      billAmount = n;
    }
    if (input.status === "completed" && billAmount == null) {
      return { ok: false, error: "Enter the bill amount before marking laundry completed." };
    }
    const now = nowIST().dt;
    await db.put("laundryOrders", order.id, {
      ...order,
      billAmount,
      status: input.status,
      updatedAt: now,
      completedAt: input.status === "completed" ? (order.completedAt ?? now) : null,
    });
    refresh();
    return { ok: true, id: order.id };
  });
}

export async function deleteLaundryOrder(id: string): Promise<Result> {
  return withSerial(`laundry:${id}`, async () => {
    await requireAdmin();
    const order = await db.get<LaundryOrder>("laundryOrders", text(id, 40));
    if (!order) return { ok: false, error: "This laundry entry no longer exists." };
    await db.del("laundryOrders", order.id);
    refresh();
    return { ok: true };
  });
}


// ---------- custom calendar events ----------
// Informational only: these never block rooms or change availability/pricing.

export async function saveCalendarEvent(input: CalendarEventInput): Promise<Result> {
  return withSerial("calendarEvents", async () => {
    await requireAdmin();
    const checked = validateCalendarEvent(input);
    if (!checked.ok) return checked;
    const existing = input.id ? await db.get<CalendarEvent>("calendarEvents", text(input.id, 40)) : null;
    if (input.id && !existing) return { ok: false, error: "This event no longer exists." };
    const now = new Date().toISOString();
    const event: CalendarEvent = {
      id: existing?.id ?? newId(),
      ...checked.value,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };
    await db.put("calendarEvents", event.id, event);
    revalidatePath("/admin", "layout");
    return { ok: true, id: event.id };
  });
}

export async function deleteCalendarEvent(id: string): Promise<Result> {
  return withSerial("calendarEvents", async () => {
    await requireAdmin();
    const event = await db.get<CalendarEvent>("calendarEvents", text(id, 40));
    if (!event) return { ok: false, error: "This event no longer exists." };
    await db.del("calendarEvents", event.id);
    revalidatePath("/admin", "layout");
    return { ok: true };
  });
}

// ---------- booking-confirmation message settings ----------

export type ConfirmationMessageSettingsResult =
  | { ok: true; settings: ConfirmationMessageSettings }
  | { ok: false; error: string };

export async function saveConfirmationMessageSettings(
  input: ConfirmationMessageSettingsInput,
): Promise<ConfirmationMessageSettingsResult> {
  return withSerial("confirmationMessageSettings", async () => {
    await requireAdmin();
    const checked = validateConfirmationMessageSettings(input);
    if (!checked.ok) return checked;
    const settings: ConfirmationMessageSettings = {
      id: "confirmationMessage",
      ...checked.value,
      updatedAt: new Date().toISOString(),
    };
    await db.put("settings", settings.id, settings);
    revalidatePath("/admin", "layout");
    return { ok: true, settings };
  });
}
