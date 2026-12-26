import { unstable_cache } from "next/cache";
import { getBlocksEndingFrom, getBookingsEndingFrom, getRooms, getRules } from "./data";
import type { Room } from "./rooms";
import type { RateRule } from "./types";
import { addDays, datePart, todayIST } from "./time";

/** Only what visitors may see: which rooms are taken and when. No names, phones or notes. */
export type Busy = { roomId: string; start: string; end: string; kind: "booking" | "block" };

async function loadPublicData(): Promise<{ rooms: Room[]; rules: RateRule[]; busy: Busy[] }> {
  const today = todayIST();
  const [rooms, rules, bookings, blocks] = await Promise.all([
    getRooms(),
    getRules(),
    getBookingsEndingFrom(addDays(today, -1)),
    getBlocksEndingFrom(today),
  ]);
  const busy: Busy[] = [];
  for (const b of bookings) {
    if (b.status !== "confirmed" || datePart(b.end) < addDays(today, -1)) continue;
    for (const r of b.rooms) busy.push({ roomId: r.roomId, start: b.start, end: b.end, kind: "booking" });
  }
  for (const k of blocks) {
    if (datePart(k.end) < today) continue;
    for (const id of k.roomIds) busy.push({ roomId: id, start: k.start, end: k.end, kind: "block" });
  }
  return {
    // The owner's price replaces the placeholder, and rooms switched off are hidden.
    rooms: rooms.filter((r) => r.active).map(({ baseRate, active: _a, ...r }) => ({ ...r, rate: baseRate })),
    rules,
    busy,
  };
}

/**
 * Public pages share one cached copy for up to a minute, so a visit does not wait on the database.
 * Anything the owner saves in the admin clears it straight away (tag "public").
 */
export const getPublicData = unstable_cache(loadPublicData, ["public-data-v1"], { revalidate: 60, tags: ["public"] });
