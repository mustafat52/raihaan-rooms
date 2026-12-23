"use client";

import { Clock } from "lucide-react";
import { useBooking } from "@/lib/booking-context";
import type { Busy } from "@/lib/public-data";
import type { Room } from "@/lib/rooms";
import type { RateRule } from "@/lib/types";
import { DAY_USE, dayUsePrice } from "@/lib/stay";
import { addDays, datePart, fmtDate, fmtTime, money, timePart, todayIST } from "@/lib/time";

type Gap = { date: string; from: string; to: string };

const mins = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

/** Same-day gaps between one guest leaving and the next arriving, long enough for a day use. */
export function findGaps(busy: Busy[], roomId: string, fromDate: string, days = 45): Gap[] {
  const mine = busy.filter((b) => b.roomId === roomId).sort((a, b) => a.start.localeCompare(b.start));
  const out: Gap[] = [];
  for (let i = 0; i < mine.length; i++) {
    const a = mine[i];
    const date = datePart(a.end);
    if (date < fromDate || date > addDays(fromDate, days)) continue;
    // Anything else still running past this check-out blocks the gap.
    const next = mine.slice(i + 1).find((n) => n.end > a.end);
    if (!next || datePart(next.start) !== date || next.start < a.end) continue;
    if (mine.some((o) => o !== a && o !== next && o.start < next.start && o.end > a.end)) continue;
    const from = timePart(a.end);
    const gapMins = mins(timePart(next.start)) - mins(from);
    if (gapMins < DAY_USE.minHours * 60) continue;
    const to = hhmm(Math.min(mins(timePart(next.start)), mins(from) + DAY_USE.maxHours * 60));
    out.push({ date, from, to });
  }
  const seen = new Set<string>();
  return out.filter((g) => (seen.has(g.date + g.from) ? false : (seen.add(g.date + g.from), true))).slice(0, 4);
}

export default function FreeGaps({ room, rules, busy, dayPct }: { room: Room; rules: RateRule[]; busy: Busy[]; dayPct: number }) {
  const b = useBooking();
  const gaps = findGaps(busy, room.id, todayIST());
  if (gaps.length === 0) return null;
  return (
    <section aria-labelledby="gaps-h" className="rounded-3xl border border-line bg-white p-5">
      <h2 id="gaps-h" className="text-2xl">Free for a few hours</h2>
      <p className="mt-1 text-sm text-slate">One guest leaves and the next arrives the same day. You can use the room in between.</p>
      <ul className="mt-3 divide-y divide-line">
        {gaps.map((g) => {
          const price = dayUsePrice(room.id, g.date, room.rate, rules, dayPct);
          return (
            <li key={g.date + g.from}>
              <button
                type="button"
                onClick={() => b.startDayUse(g.date, g.from, g.to)}
                className="flex min-h-14 w-full items-center gap-3 py-2 text-left hover:text-gold"
              >
                <Clock size={18} aria-hidden className="shrink-0 text-gold" />
                <span className="flex-1">
                  <span className="block font-medium">{fmtDate(g.date, "day")}</span>
                  <span className="text-sm text-slate">{fmtTime(g.from)} to {fmtTime(g.to)}</span>
                </span>
                {price != null && <span className="text-sm font-medium">{money(price)}</span>}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
