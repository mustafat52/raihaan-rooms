import { db } from "./db";
import type { Where } from "./db/types";
import { ROOMS, type Room } from "./rooms";
import type { Block, Booking, Expense, Payment, RateRule, RoomSetting, RoomStatus } from "./types";

export type AdminRoom = Room & { baseRate: number | null; active: boolean };

export async function getBookings(where?: Where[]): Promise<Booking[]> {
  const list = await db.list<Booking>("bookings", where);
  return list.sort((a, b) => a.start.localeCompare(b.start));
}

/** Bookings that end on/after a date — what most screens need, without old history. */
export const getBookingsEndingFrom = (date: string) =>
  getBookings([{ field: "end", gte: `${date}T00:00` }]);

export async function getBlocks(where?: Where[]): Promise<Block[]> {
  const list = await db.list<Block>("blocks", where);
  return list.sort((a, b) => a.start.localeCompare(b.start));
}

export const getBlocksEndingFrom = (date: string) =>
  getBlocks([{ field: "end", gte: `${date}T00:00` }]);

export async function getRules(): Promise<RateRule[]> {
  const list = await db.list<RateRule>("rules");
  return list.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

/** The room list from lib/rooms.ts, with the owner's edits, price and on/off switch applied. */
export async function getRooms(): Promise<AdminRoom[]> {
  const settings = new Map((await db.list<RoomSetting>("rooms")).map((s) => [s.id, s]));
  return ROOMS.map((r) => {
    const s = settings.get(r.id);
    return { ...r, ...(s?.edits ?? {}), baseRate: s?.baseRate ?? r.rate, active: s?.active ?? true };
  });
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
