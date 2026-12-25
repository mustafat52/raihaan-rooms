"use server";

import { revalidatePath, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import {
  createStaffSession,
  destroyStaffSession,
  loginBlocked,
  recordLogin,
  requireStaff,
  staffPasswordConfigured,
  staffPasswordOk,
} from "@/lib/auth";
import { db } from "@/lib/db";
import { deleteIdPhoto, saveIdPhoto, sniff } from "@/lib/id-storage";
import { ID_TYPES } from "@/lib/id-types";
import { emptyStay } from "@/lib/staff-data";
import { DT_RE, newId } from "@/lib/time";
import type { Booking, Guest, Stay } from "@/lib/types";

export type StayResult = { ok: true; stay: Stay } | { ok: false; error: string };

const text = (v: unknown, max: number) => String(v ?? "").trim().slice(0, max);
const MAX_GUESTS = 20;
const MAX_PHOTOS = 3;
const MAX_BYTES = 4 * 1024 * 1024;
const refresh = () => {
  updateTag("public");
  revalidatePath("/staff", "layout");
  revalidatePath("/admin", "layout");
};

// ---------- sign in ----------

export async function staffLogin(_prev: { error?: string } | undefined, form: FormData): Promise<{ error?: string }> {
  if (!staffPasswordConfigured()) return { error: "The staff password is not set on the server yet. Ask the owner to add STAFF_PASSWORD." };
  if (await loginBlocked()) return { error: "Too many wrong tries. Please wait 15 minutes and try again." };
  if (!staffPasswordOk(String(form.get("password") ?? ""))) {
    await recordLogin(false);
    return { error: "That password is not right." };
  }
  await recordLogin(true);
  try {
    await createStaffSession();
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Could not sign in." };
  }
  redirect("/staff");
}

export async function staffLogout() {
  await destroyStaffSession();
  redirect("/staff/login");
}

// ---------- the stay record ----------

async function load(bookingId: string): Promise<{ booking: Booking; stay: Stay } | null> {
  const booking = await db.get<Booking>("bookings", bookingId);
  if (!booking || booking.status !== "confirmed") return null;
  return { booking, stay: (await db.get<Stay>("stays", bookingId)) ?? emptyStay(bookingId) };
}

async function commit(stay: Stay): Promise<StayResult> {
  const next = { ...stay, updatedAt: new Date().toISOString() };
  await db.put<Stay>("stays", stay.id, next);
  refresh();
  return { ok: true, stay: next };
}

const NOT_FOUND: StayResult = { ok: false, error: "This booking is not confirmed or no longer exists." };

/** Records the real arrival. `at` is "YYYY-MM-DDTHH:mm" in India time; null clears it. */
export async function setArrival(bookingId: string, at: string | null): Promise<StayResult> {
  await requireStaff();
  const cur = await load(bookingId);
  if (!cur) return NOT_FOUND;
  if (at !== null && !DT_RE.test(at)) return { ok: false, error: "Enter a valid arrival time." };
  if (at === null && cur.stay.departedAt) return { ok: false, error: "Clear the departure first." };
  if (at && cur.stay.departedAt && cur.stay.departedAt < at) return { ok: false, error: "Arrival cannot be after departure." };
  return commit({ ...cur.stay, arrivedAt: at });
}

export async function setDeparture(bookingId: string, at: string | null): Promise<StayResult> {
  await requireStaff();
  const cur = await load(bookingId);
  if (!cur) return NOT_FOUND;
  if (at !== null) {
    if (!DT_RE.test(at)) return { ok: false, error: "Enter a valid departure time." };
    if (!cur.stay.arrivedAt) return { ok: false, error: "Record the arrival first." };
    if (at < cur.stay.arrivedAt) return { ok: false, error: "Departure cannot be before arrival." };
  }
  return commit({ ...cur.stay, departedAt: at });
}

export async function saveStaffNote(bookingId: string, note: string): Promise<StayResult> {
  await requireStaff();
  const cur = await load(bookingId);
  if (!cur) return NOT_FOUND;
  return commit({ ...cur.stay, staffNote: text(note, 500) });
}

export type GuestInput = { id?: string; name: string; its: string; idType: string };

export async function saveGuest(bookingId: string, input: GuestInput): Promise<StayResult> {
  await requireStaff();
  const cur = await load(bookingId);
  if (!cur) return NOT_FOUND;
  const name = text(input.name, 80);
  if (!name) return { ok: false, error: "Enter the guest's name." };
  const its = text(input.its, 20).replace(/\s/g, "");
  if (its && !/^\d{8}$/.test(its)) return { ok: false, error: "An ITS number has 8 digits." };
  const idType = ID_TYPES.includes(input.idType) ? input.idType : "Other";
  const guests = [...cur.stay.guests];
  const i = input.id ? guests.findIndex((g) => g.id === input.id) : -1;
  if (i >= 0) guests[i] = { ...guests[i], name, its, idType };
  else {
    if (guests.length >= MAX_GUESTS) return { ok: false, error: `Up to ${MAX_GUESTS} guests can be recorded.` };
    guests.push({ id: newId(), name, its, idType, idPhotos: [] });
  }
  return commit({ ...cur.stay, guests });
}

export async function removeGuest(bookingId: string, guestId: string): Promise<StayResult> {
  await requireStaff();
  const cur = await load(bookingId);
  if (!cur) return NOT_FOUND;
  const gone = cur.stay.guests.find((g) => g.id === guestId);
  const res = await commit({ ...cur.stay, guests: cur.stay.guests.filter((g) => g.id !== guestId) });
  for (const k of gone?.idPhotos ?? []) await deleteIdPhoto(k);
  return res;
}

export async function addIdPhoto(bookingId: string, guestId: string, form: FormData): Promise<StayResult> {
  await requireStaff();
  const cur = await load(bookingId);
  if (!cur) return NOT_FOUND;
  const g = cur.stay.guests.find((x) => x.id === guestId);
  if (!g) return { ok: false, error: "Save the guest's name first, then add the photo." };
  if (g.idPhotos.length >= MAX_PHOTOS) return { ok: false, error: `Up to ${MAX_PHOTOS} photos per guest (front, back and one more).` };
  const file = form.get("photo");
  if (!(file instanceof File) || file.size === 0) return { ok: false, error: "Take or choose a photo." };
  if (file.size > MAX_BYTES) return { ok: false, error: "That photo is too large." };
  const bytes = Buffer.from(await file.arrayBuffer());
  const ext = sniff(bytes);
  if (!ext) return { ok: false, error: "Only JPG, PNG or WebP photos can be added." };
  let key: string;
  try {
    key = await saveIdPhoto(bytes, ext);
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Could not save the photo." };
  }
  const guests: Guest[] = cur.stay.guests.map((x) => (x.id === guestId ? { ...x, idPhotos: [...x.idPhotos, key] } : x));
  return commit({ ...cur.stay, guests });
}

export async function removeIdPhoto(bookingId: string, guestId: string, key: string): Promise<StayResult> {
  await requireStaff();
  const cur = await load(bookingId);
  if (!cur) return NOT_FOUND;
  const g = cur.stay.guests.find((x) => x.id === guestId);
  if (!g || !g.idPhotos.includes(key)) return { ok: false, error: "That photo is already removed." };
  const res = await commit({ ...cur.stay, guests: cur.stay.guests.map((x) => (x.id === guestId ? { ...x, idPhotos: x.idPhotos.filter((k) => k !== key) } : x)) });
  await deleteIdPhoto(key);
  return res;
}
