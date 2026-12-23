import { getBlocks, getBookings, getDayUsePercent, getRooms, getRules } from "./data";
import type { Room } from "./rooms";
import type { RateRule } from "./types";
import { datePart, todayIST } from "./time";

/** Only what visitors may see: which rooms are taken and when. No names, phones or notes. */
export type Busy = { roomId: string; start: string; end: string };

export async function getPublicData(): Promise<{ rooms: Room[]; rules: RateRule[]; busy: Busy[]; dayPct: number }> {
  const [rooms, rules, bookings, blocks, dayPct] = await Promise.all([getRooms(), getRules(), getBookings(), getBlocks(), getDayUsePercent()]);
  const today = todayIST();
  const busy: Busy[] = [];
  for (const b of bookings) {
    if (b.status !== "confirmed" || datePart(b.end) < today) continue;
    for (const r of b.rooms) busy.push({ roomId: r.roomId, start: b.start, end: b.end });
  }
  for (const k of blocks) {
    if (datePart(k.end) < today) continue;
    for (const id of k.roomIds) busy.push({ roomId: id, start: k.start, end: k.end });
  }
  return {
    // The owner's price replaces the placeholder, and rooms switched off are hidden.
    rooms: rooms.filter((r) => r.active).map(({ baseRate, active: _a, ...r }) => ({ ...r, rate: baseRate })),
    rules,
    busy,
    dayPct,
  };
}
