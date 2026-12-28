import { revalidatePath } from "next/cache";
import { db } from "./db";
import { deleteIdPhoto, saveIdPhoto, sniff } from "./id-storage";
import { ID_TYPES } from "./id-types";
import { validateGuestInput, type GuestInput } from "./operations";
import { staffCanSee, emptyStay } from "./staff-data";
import { datePart, isValidDT, newId, nowIST, todayIST } from "./time";
import type { Booking, Guest, Stay } from "./types";

export type StayResult = { ok: true; stay: Stay } | { ok: false; error: string };
export type { GuestInput };

const MAX_GUESTS = 20;
const MAX_PHOTOS = 3;
const MAX_BYTES = 4 * 1024 * 1024;
const NOT_FOUND: StayResult = { ok: false, error: "This booking is not confirmed or no longer exists." };

const refresh = () => {
  revalidatePath("/staff", "layout");
  revalidatePath("/admin", "layout");
};

async function load(bookingId: string, role: "admin" | "staff") {
  const booking = await db.get<Booking>("bookings", bookingId);
  if (!booking || booking.status !== "confirmed") return null;
  if (role === "staff" && !staffCanSee(booking)) return null;
  return { booking, stay: (await db.get<Stay>("stays", bookingId)) ?? emptyStay(bookingId) };
}

async function commit(stay: Stay): Promise<StayResult> {
  const next = { ...stay, updatedAt: new Date().toISOString() };
  await db.put<Stay>("stays", stay.id, next);
  refresh();
  return { ok: true, stay: next };
}

export async function setStayArrival(role: "admin" | "staff", bookingId: string, at: string | null): Promise<StayResult> {
  const cur = await load(bookingId, role);
  if (!cur) return NOT_FOUND;
  if (at !== null && !isValidDT(at)) return { ok: false, error: "Enter a valid arrival time." };
  if (at && at > nowIST().dt && datePart(at) > todayIST()) return { ok: false, error: "Arrival cannot be in the future." };
  if (at === null && cur.stay.departedAt) return { ok: false, error: "Clear the departure first." };
  if (at && cur.stay.departedAt && cur.stay.departedAt < at) return { ok: false, error: "Arrival cannot be after departure." };
  return commit({ ...cur.stay, arrivedAt: at });
}

export async function setStayDeparture(role: "admin" | "staff", bookingId: string, at: string | null): Promise<StayResult> {
  const cur = await load(bookingId, role);
  if (!cur) return NOT_FOUND;
  if (at !== null) {
    if (!isValidDT(at)) return { ok: false, error: "Enter a valid departure time." };
    if (at > nowIST().dt && datePart(at) > todayIST()) return { ok: false, error: "Departure cannot be in the future." };
    if (!cur.stay.arrivedAt) return { ok: false, error: "Record the arrival first." };
    if (at < cur.stay.arrivedAt) return { ok: false, error: "Departure cannot be before arrival." };
  }
  return commit({ ...cur.stay, departedAt: at });
}

export async function saveStayNote(role: "admin" | "staff", bookingId: string, note: string): Promise<StayResult> {
  const cur = await load(bookingId, role);
  if (!cur) return NOT_FOUND;
  return commit({ ...cur.stay, staffNote: String(note ?? "").trim().slice(0, 500) });
}

export async function saveStayGuest(role: "admin" | "staff", bookingId: string, input: GuestInput): Promise<StayResult> {
  const cur = await load(bookingId, role);
  if (!cur) return NOT_FOUND;
  const checked = validateGuestInput(input);
  if (!checked.ok) return checked;
  const { name, phone, its } = checked.value;
  const idType = ID_TYPES.includes(checked.value.idType) ? checked.value.idType : "Other";
  const guests = [...cur.stay.guests];
  const i = input.id ? guests.findIndex((g) => g.id === input.id) : -1;
  if (input.id && i < 0) return { ok: false, error: "This guest is no longer recorded. Reload the page." };
  if (i >= 0) guests[i] = { ...guests[i], name, phone, its, idType };
  else {
    if (guests.length >= MAX_GUESTS) return { ok: false, error: `Up to ${MAX_GUESTS} guests can be recorded.` };
    guests.push({ id: newId(), name, phone, its, idType, idPhotos: [] });
  }
  return commit({ ...cur.stay, guests });
}

export async function removeStayGuest(role: "admin" | "staff", bookingId: string, guestId: string): Promise<StayResult> {
  const cur = await load(bookingId, role);
  if (!cur) return NOT_FOUND;
  const gone = cur.stay.guests.find((g) => g.id === guestId);
  const res = await commit({ ...cur.stay, guests: cur.stay.guests.filter((g) => g.id !== guestId) });
  for (const k of gone?.idPhotos ?? []) await deleteIdPhoto(k);
  return res;
}

export async function addStayIdPhoto(role: "admin" | "staff", bookingId: string, guestId: string, form: FormData): Promise<StayResult> {
  const cur = await load(bookingId, role);
  if (!cur) return NOT_FOUND;
  const g = cur.stay.guests.find((x) => x.id === guestId);
  if (!g) return { ok: false, error: "Save the guest first, then add the ID photo." };
  if (g.idPhotos.length >= MAX_PHOTOS) return { ok: false, error: `Up to ${MAX_PHOTOS} photos for this guest.` };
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

export async function removeStayIdPhoto(role: "admin" | "staff", bookingId: string, guestId: string, key: string): Promise<StayResult> {
  const cur = await load(bookingId, role);
  if (!cur) return NOT_FOUND;
  const g = cur.stay.guests.find((x) => x.id === guestId);
  if (!g || !g.idPhotos.includes(key)) return { ok: false, error: "That photo is already removed." };
  const res = await commit({
    ...cur.stay,
    guests: cur.stay.guests.map((x) => (x.id === guestId ? { ...x, idPhotos: x.idPhotos.filter((k) => k !== key) } : x)),
  });
  await deleteIdPhoto(key);
  return res;
}
