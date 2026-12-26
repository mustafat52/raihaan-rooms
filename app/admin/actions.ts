"use server";

import { revalidatePath, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import {
  createSession,
  destroySession,
  loginBlocked,
  passwordConfigured,
  passwordOk,
  recordLogin,
  requireAdmin,
} from "@/lib/auth";
import { getBlocksEndingFrom, getBookingsEndingFrom, getPayments } from "@/lib/data";
import { findConflicts, type Conflict } from "@/lib/availability";
import { ROOMS } from "@/lib/rooms";
import { addDays, datePart, diffDays, fmtDT, fmtTime, isValidDate, isValidDT, newId, timePart, todayIST } from "@/lib/time";
import { withSerial } from "@/lib/serial";
import { deleteIdPhoto } from "@/lib/id-storage";
import {
  EXPENSE_CATEGORIES,
  PAYMENT_METHODS,
  type Block,
  type Booking,
  type BookingStatus,
  type Expense,
  type Payment,
  type PaymentMethod,
  type RateRule,
  type RoomEdits,
  type RoomSetting,
  type Stay,
} from "@/lib/types";
import { bookingTotal, receivedFor } from "@/lib/payments";
import { deletePhoto, isAllowedPhoto, isUploaded, savePhoto, sniff } from "@/lib/storage";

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

// ---------- sign in ----------

export async function login(_prev: { error?: string } | undefined, form: FormData): Promise<{ error?: string }> {
  if (!passwordConfigured()) {
    return { error: "The admin password is not set on the server yet. Add ADMIN_PASSWORD in the hosting settings." };
  }
  if (await loginBlocked("admin")) return { error: "Too many wrong tries. Please wait 15 minutes and try again." };
  if (!passwordOk(String(form.get("password") ?? ""))) {
    await recordLogin(false, "admin");
    return { error: "That password is not right." };
  }
  await recordLogin(true, "admin");
  try {
    await createSession();
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Could not sign in." };
  }
  redirect("/admin");
}

export async function logout() {
  await destroySession();
  redirect("/admin/login");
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
  const rooms = input.rooms
    .filter((r) => ROOMS.some((x) => x.id === r.roomId) && !seen.has(r.roomId) && seen.add(r.roomId))
    .map((r) => ({
      roomId: r.roomId,
      amount: r.amount == null || !Number.isFinite(Number(r.amount)) ? null : num(r.amount, 0, 10_000_000),
    }));
  // A daytime enquiry arrives with no room. The owner picks one when confirming.
  if (rooms.length === 0 && input.status === "confirmed") return { ok: false, error: "Choose a room to confirm this booking." };

  const existing = input.id ? await db.get<Booking>("bookings", input.id) : null;
  if (input.id && !existing) return { ok: false, error: "This booking no longer exists." };

  if (input.status === "confirmed") {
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
  const advance = existingPayments.length > 0 ? (existing?.advance ?? 0) : num(input.advance, 0, 10_000_000);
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
  const booking: Booking = {
    id: existing?.id ?? newId(),
    status: input.status,
    source: existing?.source ?? "manual",
    name,
    phone: text(input.phone, 25),
    its,
    city: text(input.city, 60),
    rooms,
    start: input.start,
    end: input.end,
    adults: num(input.adults, 1, 50),
    children: num(input.children, 0, 50),
    advance,
    notes: text(input.notes, 600),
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
  if (status === "confirmed" && b.rooms.length === 0) {
    return { ok: false, error: "Allot a room first, then confirm. Open the booking to pick one." };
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
  await db.put("bookings", id, { ...b, status, updatedAt: new Date().toISOString() });
  refresh();
  return { ok: true, id };
}

export async function deleteBooking(id: string): Promise<Result> {
  return withSerial("bookings", () => deleteBookingInner(id));
}

async function deleteBookingInner(id: string): Promise<Result> {
  await requireAdmin();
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
  const roomIds = [...new Set(input.roomIds)].filter((id) => ROOMS.some((r) => r.id === id));
  if (roomIds.length === 0) return { ok: false, error: "Choose at least one room to lock." };
  if (!isValidDT(input.start) || !isValidDT(input.end)) return { ok: false, error: "Choose real dates and times to lock." };
  if (input.end <= input.start) return { ok: false, error: "The end must be after the start." };

  const bookings = await getBookingsEndingFrom(addDays(datePart(input.start), -1));
  for (const id of roomIds) {
    const hit = findConflicts(id, input, bookings, [], undefined, { housekeepingBuffer: false })[0];
    if (hit) return { ok: false, error: `${conflictText(id, hit)} Cancel or move that booking first.` };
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
  if (input.kind === "weekday" && input.weekdays.length === 0) return { ok: false, error: "Choose at least one day of the week." };
  if (input.kind === "dates" && (!isValidDate(input.from) || !isValidDate(input.to) || input.to < input.from)) {
    return { ok: false, error: "Choose a real first and last date." };
  }
  if (input.kind === "weekday" && input.weekdays.some((d) => !Number.isInteger(d) || d < 0 || d > 6)) {
    return { ok: false, error: "Choose days of the week." };
  }
  const value = Number(input.value);
  if (!Number.isFinite(value)) return { ok: false, error: "Enter the price or the percentage." };
  if (input.mode === "set" && value <= 0) return { ok: false, error: "Enter a price above zero." };
  if (input.mode === "percent" && (value < -90 || value > 500)) return { ok: false, error: "Enter a percentage between -90 and 500." };

  const existing = input.id ? await db.get<RateRule>("rules", input.id) : null;
  const rule: RateRule = {
    id: existing?.id ?? newId(),
    name,
    kind: input.kind,
    weekdays: [...new Set(input.weekdays.filter((d) => d >= 0 && d <= 6))],
    from: input.from,
    to: input.to,
    hMonthFrom: num(input.hMonthFrom, 1, 12),
    hDayFrom: num(input.hDayFrom, 1, 30),
    hMonthTo: num(input.hMonthTo, 1, 12),
    hDayTo: num(input.hDayTo, 1, 30),
    roomIds: input.roomIds.filter((id) => ROOMS.some((r) => r.id === id)),
    mode: input.mode === "percent" ? "percent" : "set",
    value,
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

  const receivedWithoutThis = advance +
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
