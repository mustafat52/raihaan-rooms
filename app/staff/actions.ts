"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { destroyStaffSession, requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { getRooms, getWifiRequests } from "@/lib/data";
import { isCurrentBooking, openWifiRequest, wifiGuestSnapshot } from "@/lib/operations";
import { ROOMS } from "@/lib/rooms";
import { withSerial } from "@/lib/serial";
import { staffCanSee } from "@/lib/staff-data";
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
import { newId, nowIST } from "@/lib/time";
import type { Booking, RoomStatus, Stay, WifiRequest } from "@/lib/types";

export type { GuestInput, StayResult };

const refresh = () => {
  revalidatePath("/staff", "layout");
  revalidatePath("/admin", "layout");
};

export async function staffLogout() {
  await destroyStaffSession();
  redirect("/login");
}

// Every stay edit runs one at a time per booking, whichever panel made it.
export async function setArrival(bookingId: string, at: string | null) {
  return withSerial(`stay:${bookingId}`, async () => { await requireStaff(); return setStayArrival("staff", bookingId, at); });
}
export async function setDeparture(bookingId: string, at: string | null) {
  return withSerial(`stay:${bookingId}`, async () => { await requireStaff(); return setStayDeparture("staff", bookingId, at); });
}
export async function saveStaffNote(bookingId: string, note: string) {
  return withSerial(`stay:${bookingId}`, async () => { await requireStaff(); return saveStayNote("staff", bookingId, note); });
}
export async function saveGuest(bookingId: string, input: GuestInput) {
  return withSerial(`stay:${bookingId}`, async () => { await requireStaff(); return saveStayGuest("staff", bookingId, input); });
}
export async function removeGuest(bookingId: string, guestId: string) {
  return withSerial(`stay:${bookingId}`, async () => { await requireStaff(); return removeStayGuest("staff", bookingId, guestId); });
}
export async function addIdPhoto(bookingId: string, guestId: string, form: FormData) {
  return withSerial(`stay:${bookingId}`, async () => { await requireStaff(); return addStayIdPhoto("staff", bookingId, guestId, form); });
}
export async function removeIdPhoto(bookingId: string, guestId: string, key: string) {
  return withSerial(`stay:${bookingId}`, async () => { await requireStaff(); return removeStayIdPhoto("staff", bookingId, guestId, key); });
}

export type WifiResult =
  | { ok: true; request: WifiRequest; duplicate: boolean }
  | { ok: false; error: string };

/** Staff raise a Wi-Fi request for a room in a current confirmed booking. */
export async function createWifiRequest(bookingId: string, roomId: string): Promise<WifiResult> {
  return withSerial(`wifi:${bookingId}:${roomId}`, async () => {
    await requireStaff();
    const booking = await db.get<Booking>("bookings", bookingId);
    if (!booking || booking.status !== "confirmed" || !staffCanSee(booking)) {
      return { ok: false, error: "This booking is not available to staff." };
    }
    if (!booking.rooms.some((r) => r.roomId === roomId)) {
      return { ok: false, error: "Choose a room from this booking." };
    }
    const stay = await db.get<Stay>("stays", bookingId);
    if (!isCurrentBooking(booking, stay, nowIST().dt)) {
      return { ok: false, error: "Wi-Fi can be requested once the guests are in house." };
    }
    const existing = openWifiRequest(await getWifiRequests([{ field: "bookingId", eq: bookingId }]), bookingId, roomId);
    if (existing) return { ok: true, request: existing, duplicate: true };

    const rooms = await getRooms();
    const room = rooms.find((r) => r.id === roomId);
    if (!room) return { ok: false, error: "Unknown room." };
    const snapshot = wifiGuestSnapshot(booking, stay);
    const now = nowIST().dt;
    const request: WifiRequest = {
      id: newId(),
      bookingId,
      roomId,
      roomName: room.name,
      guests: snapshot.guests,
      guestDetailsIncomplete: snapshot.guestDetailsIncomplete,
      status: "pending",
      requestedAt: now,
      updatedAt: now,
      providedAt: null,
    };
    await db.put("wifiRequests", request.id, request);
    refresh();
    return { ok: true, request, duplicate: false };
  });
}

/** Marks a room cleaned and ready (or flags it as needing cleaning). */
export async function setRoomCleaning(
  roomId: string,
  status: RoomStatus["status"],
  afterBookingId?: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  await requireStaff();
  if (!ROOMS.some((r) => r.id === roomId)) return { ok: false, error: "Unknown room." };
  if (status !== "ready" && status !== "needs-cleaning") return { ok: false, error: "Choose a status." };
  const next: RoomStatus = {
    id: roomId,
    status,
    cleanedAfterBookingId: status === "ready" ? afterBookingId : undefined,
    updatedAt: new Date().toISOString(),
  };
  await db.put<RoomStatus>("roomStatus", roomId, next);
  refresh();
  return { ok: true };
}
