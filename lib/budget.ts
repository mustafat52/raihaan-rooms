import type { Busy } from "./public-data";
import type { Room } from "./rooms";
import { priceWindow, stayWindow, windowBusy, type StayWindow } from "./stay";
import type { RateRule } from "./types";
import { addDays, todayIST } from "./time";

export type BudgetMode = "stay" | "night";

export type Option = {
  rooms: Room[];
  /** Price for the whole stay (or the day) for all rooms together. */
  total: number;
  /** Total divided by nights, the figure compared when the budget is per night. */
  perNight: number;
  sleeps: number;
};

export type Plan = {
  fits: Option[];
  over: (Option & { extra: number })[];
  /** Rooms left out because the owner has not set a price yet. */
  unpriced: number;
  /** Free rooms that exist for these dates, before the budget is applied. */
  freeCount: number;
};

export type Inputs = {
  rooms: Room[];
  rules: RateRule[];
  busy: Busy[];
  dayPct: number;
  w: StayWindow;
  guests: number;
  budget: number;
  mode: BudgetMode;
};

const MAX_ROOMS = 3;
const figure = (o: Option, mode: BudgetMode) => (mode === "night" ? o.perNight : o.total);

/** The free, priced rooms that can be offered for this stay, with their prices. */
function candidates(i: Inputs) {
  const free = i.rooms.filter((r) => !windowBusy(i.busy, r.id, i.w));
  const priced = free
    .map((room) => ({ room, p: priceWindow(room.id, room.rate, i.rules, i.w, i.dayPct) }))
    .filter((x): x is { room: Room; p: typeof x.p & { total: number } } => x.p.total != null);
  return { free, priced };
}

/** One room, or a small group of rooms when nobody sleeps everyone alone. */
function options(i: Inputs): { opts: Option[]; unpriced: number; freeCount: number } {
  const { free, priced } = candidates(i);
  const nights = Math.max(1, i.w.kind === "day" ? 1 : i.w.nights);
  const mk = (list: typeof priced): Option => {
    const total = list.reduce((s, x) => s + x.p.total, 0);
    return { rooms: list.map((x) => x.room), total, perNight: Math.round(total / nights), sleeps: list.reduce((s, x) => s + x.room.sleeps, 0) };
  };
  const singles = priced.filter((x) => x.room.sleeps >= i.guests).map((x) => mk([x]));
  let opts = singles;
  if (singles.length === 0) {
    // Groups of up to three rooms whose beds add up, leaving out any room that is not needed.
    const pool = [...priced].sort((a, b) => b.room.sleeps - a.room.sleeps || a.p.total - b.p.total);
    const found: Option[] = [];
    const walk = (start: number, picked: typeof priced) => {
      const cap = picked.reduce((s, x) => s + x.room.sleeps, 0);
      if (picked.length > 0 && cap >= i.guests) {
        const needed = picked.every((x) => cap - x.room.sleeps < i.guests);
        if (needed) found.push(mk(picked));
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
  const fits = sorted.filter((o) => figure(o, i.mode) <= i.budget).slice(0, 8);
  const over = sorted
    .filter((o) => figure(o, i.mode) > i.budget)
    .slice(0, 4)
    .map((o) => ({ ...o, extra: figure(o, i.mode) - i.budget }));
  return { fits, over, unpriced, freeCount };
}

export type DateTip = { checkIn: string; checkOut: string; cheapest: Option };

/** Shifted dates (up to 3 days either side, same length) where something fits the budget. Nearest first. */
export function nearbyDates(i: Inputs, checkIn: string, checkOut: string, arrival: string, departure: string): DateTip[] {
  const today = todayIST();
  const tips: DateTip[] = [];
  for (const d of [1, -1, 2, -2, 3, -3]) {
    const a = addDays(checkIn, d);
    if (a < today) continue;
    const r = stayWindow(a, addDays(checkOut, d), arrival, departure);
    if (!r || !r.ok) continue;
    const plan = planBudget({ ...i, w: r.w });
    if (plan.fits.length) tips.push({ checkIn: a, checkOut: addDays(checkOut, d), cheapest: plan.fits[0] });
    if (tips.length === 2) break;
  }
  return tips;
}
