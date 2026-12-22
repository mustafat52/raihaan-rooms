import type { RateRule } from "./types";
import { addDays, datePart, diffDays, weekdayOf } from "./time";
import { inHijriRange } from "./fatemi";

export function ruleApplies(rule: RateRule, roomId: string, iso: string): boolean {
  if (rule.roomIds.length > 0 && !rule.roomIds.includes(roomId)) return false;
  if (rule.kind === "weekday") return rule.weekdays.includes(weekdayOf(iso));
  if (rule.kind === "dates") return iso >= rule.from && iso <= rule.to;
  return inHijriRange(iso, rule.hMonthFrom, rule.hDayFrom, rule.hMonthTo, rule.hDayTo);
}

function applyRule(rule: RateRule, base: number | null): number | null {
  if (rule.mode === "set") return rule.value;
  return base == null ? null : Math.round(base * (1 + rule.value / 100));
}

export type NightPrice = { date: string; price: number | null; rule: RateRule | null };

/** Festival and date rules beat weekend rules. If two rules of the same kind overlap, the one added first wins. */
export function nightPrice(roomId: string, iso: string, base: number | null, rules: RateRule[]): NightPrice {
  const hit =
    rules.find((r) => r.kind !== "weekday" && ruleApplies(r, roomId, iso)) ??
    rules.find((r) => r.kind === "weekday" && ruleApplies(r, roomId, iso)) ??
    null;
  return { date: iso, price: hit ? applyRule(hit, base) : base, rule: hit };
}

/** The nights of a stay: each date from check-in up to, not including, check-out. A same-day stay counts as one night. */
export function stayNights(start: string, end: string): string[] {
  const a = datePart(start);
  const n = Math.max(1, diffDays(a, datePart(end)));
  return Array.from({ length: n }, (_, i) => addDays(a, i));
}

export type Quote = { nights: NightPrice[]; total: number | null };

export function quote(roomId: string, start: string, end: string, base: number | null, rules: RateRule[]): Quote {
  const nights = stayNights(start, end).map((d) => nightPrice(roomId, d, base, rules));
  const total = nights.some((n) => n.price == null) ? null : nights.reduce((s, n) => s + (n.price ?? 0), 0);
  return { nights, total };
}

/** "2 nights x ₹1,500 + 1 night x ₹2,000 (Weekend)" */
export function describeQuote(q: Quote, fmt: (n: number | null) => string): string {
  const groups: { price: number | null; label: string; n: number }[] = [];
  for (const night of q.nights) {
    const label = night.rule?.name ?? "";
    const g = groups.find((x) => x.price === night.price && x.label === label);
    if (g) g.n++;
    else groups.push({ price: night.price, label, n: 1 });
  }
  return groups
    .map((g) => `${g.n} night${g.n === 1 ? "" : "s"} × ${fmt(g.price)}${g.label ? ` (${g.label})` : ""}`)
    .join(" + ");
}
