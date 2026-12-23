import { db } from "./db";
import { ROOMS, type Room } from "./rooms";
import { DAY_USE } from "./stay";
import type { Block, Booking, RateRule, RoomSetting, SiteSettings } from "./types";

export type AdminRoom = Room & { baseRate: number | null; active: boolean };

export async function getBookings(): Promise<Booking[]> {
  const list = await db.list<Booking>("bookings");
  return list.sort((a, b) => a.start.localeCompare(b.start));
}

export async function getBlocks(): Promise<Block[]> {
  const list = await db.list<Block>("blocks");
  return list.sort((a, b) => a.start.localeCompare(b.start));
}

export async function getRules(): Promise<RateRule[]> {
  const list = await db.list<RateRule>("rules");
  return list.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export async function getDayUsePercent(): Promise<number> {
  const s = await db.get<SiteSettings>("settings", "site");
  const n = Number(s?.dayUsePercent);
  return Number.isFinite(n) && n >= 10 && n <= 100 ? n : DAY_USE.defaultPercent;
}

/** The room list from lib/rooms.ts, with the owner's edits, price and on/off switch applied. */
export async function getRooms(): Promise<AdminRoom[]> {
  const settings = new Map((await db.list<RoomSetting>("rooms")).map((s) => [s.id, s]));
  return ROOMS.map((r) => {
    const s = settings.get(r.id);
    return { ...r, ...(s?.edits ?? {}), baseRate: s?.baseRate ?? r.rate, active: s?.active ?? true };
  });
}

export async function loadAll() {
  const [rooms, bookings, blocks, rules, dayPct] = await Promise.all([
    getRooms(),
    getBookings(),
    getBlocks(),
    getRules(),
    getDayUsePercent(),
  ]);
  return { rooms, bookings, blocks, rules, dayPct };
}
