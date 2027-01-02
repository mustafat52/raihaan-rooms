import { db } from "./db";
import type { Where } from "./db/types";
import { ROOMS, sortByRoomId, sortRoomIds, sortRooms, type Room } from "./rooms";
import type { Block, Booking, CalendarEvent, ConfirmationMessageSettings, Expense, LaundryOrder, Payment, RateRule, RoomSetting, RoomStatus, Stay, WifiRequest } from "./types";
import { withConfirmationMessageDefaults } from "./confirmation-message";

export type AdminRoom = Room & { baseRate: number | null; active: boolean };

export async function getBookings(where?: Where[]): Promise<Booking[]> {
  const list = await db.list<Booking>("bookings", where);
  // A booking's rooms are stored in the order they were picked; every screen
  // that names them shows the house order (Ground, 3rd, 5th, Dummas last).
  return list
    .map((b) => ({ ...b, rooms: sortByRoomId(b.rooms, (r) => r.roomId) }))
    .sort((a, b) => a.start.localeCompare(b.start));
}

/** One booking, with its rooms in house order like getBookings. */
export async function getBooking(id: string): Promise<Booking | null> {
  const b = await db.get<Booking>("bookings", id);
  return b ? { ...b, rooms: sortByRoomId(b.rooms, (r) => r.roomId) } : null;
}

/** Bookings that end on/after a date — what most screens need, without old history. */
export const getBookingsEndingFrom = (date: string) =>
  getBookings([{ field: "end", gte: `${date}T00:00` }]);

export async function getBlocks(where?: Where[]): Promise<Block[]> {
  const list = await db.list<Block>("blocks", where);
  return list
    .map((k) => ({ ...k, roomIds: sortRoomIds(k.roomIds) }))
    .sort((a, b) => a.start.localeCompare(b.start));
}

export const getBlocksEndingFrom = (date: string) =>
  getBlocks([{ field: "end", gte: `${date}T00:00` }]);

export async function getRules(): Promise<RateRule[]> {
  const list = await db.list<RateRule>("rules");
  return list
    .map((r) => ({ ...r, roomIds: sortRoomIds(r.roomIds) }))
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

/**
 * The room list from lib/rooms.ts, with the owner's edits, price and on/off
 * switch applied, in house order (Ground, 3rd, 5th, Dummas last) — so every
 * dropdown, grid and checkbox list built from this inherits the order, even
 * after the owner edits a room's floor.
 */
export async function getRooms(): Promise<AdminRoom[]> {
  const settings = new Map((await db.list<RoomSetting>("rooms")).map((s) => [s.id, s]));
  return sortRooms(
    ROOMS.map((r) => {
      const s = settings.get(r.id);
      return { ...r, ...(s?.edits ?? {}), baseRate: s?.baseRate ?? r.rate, active: s?.active ?? true };
    }),
  );
}

/** Arrival/departure records keyed by booking id, for cancellation guards. */
export async function getStays(): Promise<Map<string, Stay>> {
  return new Map((await db.list<Stay>("stays")).map((s) => [s.id, s]));
}

export async function getRoomStatuses(): Promise<Map<string, RoomStatus>> {
  return new Map((await db.list<RoomStatus>("roomStatus")).map((s) => [s.id, s]));
}

export async function loadAll() {
  const [rooms, bookings, blocks, rules] = await Promise.all([
    getRooms(),
    getBookings(),
    getBlocks(),
    getRules(),
  ]);
  return { rooms, bookings, blocks, rules };
}

export async function getPayments(where?: Where[]): Promise<Payment[]> {
  const list = await db.list<Payment>("payments", where);
  return list.sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
}

export async function getExpenses(where?: Where[]): Promise<Expense[]> {
  const list = await db.list<Expense>("expenses", where);
  return list.sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
}

export async function getWifiRequests(where?: Where[]): Promise<WifiRequest[]> {
  const list = await db.list<WifiRequest>("wifiRequests", where);
  const rank = { pending: 0, provided: 1, cancelled: 2 } as const;
  return list.sort((a, b) => rank[a.status] - rank[b.status] || b.requestedAt.localeCompare(a.requestedAt));
}

export async function getLaundryOrders(where?: Where[]): Promise<LaundryOrder[]> {
  const list = await db.list<LaundryOrder>("laundryOrders", where);
  const rank = { new: 0, "in-progress": 1, completed: 2, cancelled: 3 } as const;
  return list.sort((a, b) => rank[a.status] - rank[b.status] || b.createdAt.localeCompare(a.createdAt));
}

export async function getCalendarEvents(where?: Where[]): Promise<CalendarEvent[]> {
  const list = await db.list<CalendarEvent>("calendarEvents", where);
  return list.sort((a, b) => a.startDate.localeCompare(b.startDate) || a.endDate.localeCompare(b.endDate));
}

/** Confirmation-message footer settings, with the existing Google Maps address as the default location. */
export async function getConfirmationMessageSettings(): Promise<ConfirmationMessageSettings> {
  return withConfirmationMessageDefaults(
    await db.get<ConfirmationMessageSettings>("settings", "confirmationMessage"),
  );
}
