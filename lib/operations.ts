import { fmtDT, money } from "./time";
import type { Booking, Guest, LaundryItem, LaundryOrder, Stay, WifiRequest } from "./types";

const clean = (v: unknown, max: number) => String(v ?? "").trim().slice(0, max);
export const phoneDigits = (v: unknown) => clean(v, 30).replace(/\D/g, "");
export const validPhone = (v: unknown) => {
  const d = phoneDigits(v);
  return d.length >= 10 && d.length <= 15;
};
export const validIts = (v: unknown) => /^\d{8}$/.test(clean(v, 20).replace(/\s/g, ""));

export type GuestInput = { id?: string; name: string; phone: string; its: string; idType: string };

export function validateGuestInput(input: GuestInput): { ok: true; value: Required<Omit<GuestInput, "id">> & { id?: string } } | { ok: false; error: string } {
  const name = clean(input.name, 80);
  if (name.length < 2) return { ok: false, error: "Enter the guest's full name." };
  const phone = clean(input.phone, 25);
  if (!validPhone(phone)) return { ok: false, error: "Enter a phone number with 10 to 15 digits." };
  const its = clean(input.its, 20).replace(/\s/g, "");
  if (!validIts(its)) return { ok: false, error: "Enter the guest's 8-digit ITS number." };
  return { ok: true, value: { id: input.id, name, phone, its, idType: clean(input.idType, 40) || "Other" } };
}

export function checkInStatus(stay: Stay | null, expectedGuests: number) {
  const guests = stay?.guests ?? [];
  const completeGuests = guests.filter((g) => g.name.trim() && validPhone(g.phone ?? "") && validIts(g.its));
  const idGuest = guests.find((g) => g.idPhotos.length > 0) ?? null;
  const detailsComplete = expectedGuests > 0 && completeGuests.length >= expectedGuests;
  return {
    recorded: guests.length,
    completeGuests: completeGuests.length,
    expectedGuests,
    detailsComplete,
    idCollected: Boolean(idGuest),
    idGuestName: idGuest?.name ?? "",
    complete: detailsComplete && Boolean(idGuest),
  };
}

/** Snapshot for a Wi-Fi request. Falls back to the booker so operations are never blocked. */
export function wifiGuestSnapshot(booking: Booking, stay: Stay | null) {
  const expected = booking.adults + booking.children;
  const recorded = (stay?.guests ?? [])
    .filter((g) => g.name.trim())
    .map((g) => ({ name: g.name.trim(), phone: (g.phone ?? "").trim() }));
  const incomplete =
    recorded.length < expected || recorded.some((g) => !validPhone(g.phone));
  const guests = recorded.length > 0 ? recorded : [{ name: booking.name, phone: booking.phone }];
  return { guests, guestDetailsIncomplete: incomplete || recorded.length === 0 };
}

export const openWifiRequest = (requests: WifiRequest[], bookingId: string, roomId: string) =>
  requests.find((r) => r.bookingId === bookingId && r.roomId === roomId && r.status === "pending") ?? null;

export function isCurrentBooking(booking: Booking, stay: Stay | null, now: string): boolean {
  if (booking.status !== "confirmed") return false;
  if (stay?.departedAt) return false;
  if (stay?.arrivedAt) return true;
  return booking.start <= now && now < booking.end;
}

export type LaundryInput = {
  roomId: string;
  guestName: string;
  phone: string;
  items: unknown;
  note?: string;
  website?: string;
};

export function validateLaundryInput(input: LaundryInput, roomIds: string[]):
  | { ok: true; value: { roomId: string; guestName: string; phone: string; items: LaundryItem[]; note: string } }
  | { ok: false; error: string } {
  if (clean(input.website, 100)) return { ok: false, error: "Could not save. Please try again." };
  const roomId = clean(input.roomId, 40);
  if (!roomIds.includes(roomId)) return { ok: false, error: "Choose the room number." };
  const guestName = clean(input.guestName, 80);
  if (guestName.length < 2) return { ok: false, error: "Enter one guest's name." };
  const phone = clean(input.phone, 25);
  if (!validPhone(phone)) return { ok: false, error: "Enter a phone number with 10 to 15 digits." };
  if (!Array.isArray(input.items) || input.items.length === 0) {
    return { ok: false, error: "Add at least one clothing item." };
  }
  if (input.items.length > 30) return { ok: false, error: "Up to 30 clothing lines can be added." };
  const items: LaundryItem[] = [];
  for (const raw of input.items) {
    const row = (raw ?? {}) as Record<string, unknown>;
    const name = clean(row.name, 60);
    const quantity = Number(row.quantity);
    if (!name) return { ok: false, error: "Enter the name of every clothing item." };
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 100) {
      return { ok: false, error: "Every quantity must be between 1 and 100." };
    }
    items.push({ name, quantity });
  }
  if (items.reduce((sum, i) => sum + i.quantity, 0) > 300) {
    return { ok: false, error: "That is more than 300 clothes. Split it into two entries." };
  }
  return { ok: true, value: { roomId, guestName, phone, items, note: clean(input.note, 300) } };
}

export function laundryReceiptText(order: LaundryOrder): string {
  const lines = [
    "*Raihan Rooms — Laundry receipt*",
    "",
    `Reference: ${order.reference}`,
    `Room: ${order.roomName}`,
    `Guest: ${order.guestName}`,
    `Date: ${fmtDT(order.createdAt.slice(0, 16))}`,
    "",
    "*Clothes*",
    ...order.items.map((i) => `- ${i.name} × ${i.quantity}`),
  ];
  if (order.note) lines.push("", `Note: ${order.note}`);
  lines.push("", `*Bill amount: ${order.billAmount == null ? "To be confirmed" : money(order.billAmount)}*`);
  lines.push(order.status === "completed" ? "Your laundry is completed. Thank you." : "We will inform you when your laundry is completed.");
  return lines.join("\n");
}

export const guestHasCompleteDetails = (g: Guest) =>
  Boolean(g.name.trim() && validPhone(g.phone ?? "") && validIts(g.its));
