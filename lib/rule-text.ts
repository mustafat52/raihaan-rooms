import { FATEMI_MONTHS } from "./fatemi";
import { ruleApplies } from "./pricing";
import type { RateRule } from "./types";
import { addDays, fmtDate } from "./time";

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export function ruleWhen(r: RateRule): string {
  if (r.kind === "weekday") return r.weekdays.map((d) => DAYS[d].slice(0, 3)).join(", ");
  if (r.kind === "dates") return r.from === r.to ? fmtDate(r.from) : `${fmtDate(r.from)} to ${fmtDate(r.to)}`;
  const a = `${r.hDayFrom} ${FATEMI_MONTHS[r.hMonthFrom - 1]}`;
  const b = `${r.hDayTo} ${FATEMI_MONTHS[r.hMonthTo - 1]}`;
  return (a === b ? a : `${a} to ${b}`) + " (every year)";
}

export function rulePrice(r: RateRule, base: number | null): number | null {
  if (r.mode === "set") return r.value;
  return base == null ? null : Math.round(base * (1 + r.value / 100));
}

/** The next dates this rule is active for a room, so Fatemi festivals show as real calendar dates. */
export function nextWindow(r: RateRule, roomId: string, from: string): { from: string; to: string } | null {
  if (r.kind === "weekday") return null;
  let start: string | null = null;
  for (let i = 0; i < 800; i++) {
    const d = addDays(from, i);
    const on = ruleApplies(r, roomId, d);
    if (on && !start) start = d;
    if (!on && start) return { from: start, to: addDays(d, -1) };
  }
  return start ? { from: start, to: addDays(from, 799) } : null;
}
