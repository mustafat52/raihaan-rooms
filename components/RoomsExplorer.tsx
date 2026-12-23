"use client";

import { useMemo, useState } from "react";
import { CATEGORIES, type Room, type RoomCategory } from "@/lib/rooms";
import type { RateRule } from "@/lib/types";
import type { Busy } from "@/lib/public-data";
import { useBooking } from "@/lib/booking-context";
import { priceSummary, roomBusy } from "@/lib/public-pricing";
import { stayWindow } from "@/lib/stay";
import { fmtDate, todayIST } from "@/lib/time";
import BudgetPlanner from "./BudgetPlanner";
import RoomCard from "./RoomCard";

export default function RoomsExplorer({ rooms, rules, busy, dayPct }: { rooms: Room[]; rules: RateRule[]; busy: Busy[]; dayPct: number }) {
  const b = useBooking();
  const [cat, setCat] = useState<"All" | RoomCategory>("All");
  const today = todayIST();
  const list = cat === "All" ? rooms : rooms.filter((r) => r.category === cat);
  const win = stayWindow(b.checkIn, b.checkOut, b.arrival, b.departure);
  const dated = !!win && win.ok;

  const rows = useMemo(
    () =>
      list
        .map((r) => ({ room: r, summary: priceSummary(r.id, r.rate, rules, today), taken: dated && roomBusy(busy, r.id, b.checkIn, b.checkOut, b.arrival, b.departure) }))
        // Rooms that are free for the chosen dates come first.
        .sort((x, y) => Number(x.taken) - Number(y.taken)),
    [list, rules, busy, dated, b.checkIn, b.checkOut, b.arrival, b.departure, today],
  );
  const free = rows.filter((r) => !r.taken).length;

  return (
    <>
      <BudgetPlanner rooms={rooms} rules={rules} busy={busy} dayPct={dayPct} />
      <div className="-mx-5 overflow-x-auto px-5">
        <div role="tablist" aria-label="Room type" className="flex w-max gap-1 border-b border-line">
          {CATEGORIES.map((c) => (
            <button
              key={c}
              role="tab"
              aria-selected={cat === c}
              onClick={() => setCat(c)}
              className={`-mb-px min-h-12 border-b-2 px-4 text-[15px] font-medium transition-colors ${
                cat === c ? "border-ink text-ink" : "border-transparent text-slate hover:text-ink"
              }`}
            >
              {c === "Apartment" ? "Apartments" : c}
            </button>
          ))}
        </div>
      </div>
      <p className="mt-4 text-sm text-slate" aria-live="polite">
        {dated
          ? `${free} of ${rows.length} room${rows.length === 1 ? "" : "s"} free ${b.dayUse ? `for day use on ${fmtDate(b.checkIn, "day")}` : `from ${fmtDate(b.checkIn, "day")} to ${fmtDate(b.checkOut, "day")}`}`
          : `${rows.length} room${rows.length === 1 ? "" : "s"}. Choose your dates on the home page to see which are free.`}
      </p>
      <div className="divide-y divide-line">
        {rows.map(({ room, summary, taken }) => (
          <RoomCard key={room.id} room={room} summary={summary} taken={taken} />
        ))}
      </div>
    </>
  );
}
