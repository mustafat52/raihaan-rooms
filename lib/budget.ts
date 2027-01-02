import { nightsBetween } from "./hijri";
import { roomAvailability, stayQuote } from "./public-pricing";
import type { Busy } from "./public-data";
import { sortRooms, type Room } from "./rooms";
import type { RateRule } from "./types";
import { addDays, todayIST } from "./time";

export type BudgetMode = "stay" | "night";

export type Option = {
  rooms: Room[];
  /** Price for the whole stay, all rooms together. */
  total: number;
  perNight: number;
  sleeps: number;
};

export type Plan = {
  fits: Option[];
  over: (Option & { extra: number })[];
  /** Free rooms left out because the owner has not set a price yet. */
  unpriced: number;
  /** Rooms not certainly busy for these dates/times, before the budget is applied. */
  freeCount: number;
};

export type Inputs = {
  rooms: Room[];
  rules: RateRule[];
  busy: Busy[];
  checkIn: string;
  checkOut: string;
  /** Exact times if chosen; blank means date-only (occupied nights excluded, exact availability unconfirmed). */
  arrival?: string;
  departure?: string;
  guests: number;
  budget: number;
  mode: BudgetMode;
};

const MAX_ROOMS = 3;
const figure = (o: Option, mode: BudgetMode) => (mode === "night" ? o.perNight : o.total);

function options(i: Inputs) {
  const nights = Math.max(1, nightsBetween(i.checkIn, i.checkOut));
  const free = i.rooms.filter((r) => roomAvailability(i.busy, r.id, i.checkIn, i.checkOut, i.arrival ?? "", i.departure ?? "") !== "busy");
  const priced = free
    .map((room) => ({ room, total: stayQuote(room.id, room.rate, i.rules, i.checkIn, i.checkOut)?.total ?? null }))
    .filter((x): x is { room: Room; total: number } => x.total != null);
  const mk = (list: typeof priced): Option => {
    const total = list.reduce((s, x) => s + x.total, 0);
    return { rooms: sortRooms(list.map((x) => x.room)), total, perNight: Math.round(total / nights), sleeps: list.reduce((s, x) => s + x.room.sleeps, 0) };
  };
  let opts = priced.filter((x) => x.room.sleeps >= i.guests).map((x) => mk([x]));
  if (opts.length === 0) {
    // Nobody sleeps everyone alone: groups of up to three rooms, leaving out any room that is not needed.
    const pool = [...priced].sort((a, b) => b.room.sleeps - a.room.sleeps || a.total - b.total);
    const found: Option[] = [];
    const walk = (start: number, picked: typeof priced) => {
      const cap = picked.reduce((s, x) => s + x.room.sleeps, 0);
      if (picked.length > 0 && cap >= i.guests) {
        if (picked.every((x) => cap - x.room.sleeps < i.guests)) found.push(mk(picked));
        return;
      }
      if (picked.length === MAX_ROOMS) return;
      for (let k = start; k < pool.length; k++) walk(k + 1, [...picked, pool[k]]);
    };
    walk(0, []);
    opts = found;
  }
  return { opts, unpriced: free.length - priced.length, freeCount: free.length };
}

export function planBudget(i: Inputs): Plan {
  const { opts, unpriced, freeCount } = options(i);
  const sorted = opts.sort((a, b) => figure(a, i.mode) - figure(b, i.mode) || a.rooms.length - b.rooms.length);
  return {
    fits: sorted.filter((o) => figure(o, i.mode) <= i.budget).slice(0, 8),
    over: sorted
      .filter((o) => figure(o, i.mode) > i.budget)
      .slice(0, 4)
      .map((o) => ({ ...o, extra: figure(o, i.mode) - i.budget })),
    unpriced,
    freeCount,
  };
}

export type DateTip = { checkIn: string; checkOut: string; cheapest: Option };

/** Shifted dates (up to 3 days either side, same length) where something fits. Nearest first, at most two. */
export function nearbyDates(i: Inputs): DateTip[] {
  const today = todayIST();
  const tips: DateTip[] = [];
  for (const d of [1, -1, 2, -2, 3, -3]) {
    const checkIn = addDays(i.checkIn, d);
    if (checkIn < today) continue;
    const checkOut = addDays(i.checkOut, d);
    const plan = planBudget({ ...i, checkIn, checkOut });
    if (plan.fits.length) tips.push({ checkIn, checkOut, cheapest: plan.fits[0] });
    if (tips.length === 2) break;
  }
  return tips;
}
