"use client";

import { useMemo, useState } from "react";
import { CATEGORIES, type Room, type RoomCategory } from "@/lib/rooms";
import type { RateRule } from "@/lib/types";
import type { Busy } from "@/lib/public-data";
import { useBooking } from "@/lib/booking-context";
import { isTime, priceSummary, roomAvailability } from "@/lib/public-pricing";
import { fmtDate, todayIST } from "@/lib/time";
import AvailabilityBar from "./AvailabilityBar";
import RoomCard from "./RoomCard";

export default function RoomsExplorer({ rooms, rules, busy }: { rooms: Room[]; rules: RateRule[]; busy: Busy[] }) {
  const b = useBooking();
  const [cat, setCat] = useState<"All" | RoomCategory>("All");
  const today = todayIST();
  const list = cat === "All" ? rooms : rooms.filter((r) => r.category === cat);
  const dated = !!b.checkIn && !!b.checkOut && b.checkOut > b.checkIn;
  const timed = isTime(b.arrival) && isTime(b.departure);

  const rows = useMemo(
    () =>
      list
        .map((r) => ({ room: r, summary: priceSummary(r.id, r.rate, rules, today), taken: dated && roomAvailability(busy, r.id, b.checkIn, b.checkOut, b.arrival, b.departure) === "busy" }))
        // Rooms that are free for the chosen dates come first.
        .sort((x, y) => Number(x.taken) - Number(y.taken)),
    [list, rules, busy, dated, b.checkIn, b.checkOut, b.arrival, b.departure, today],
  );
  const free = rows.filter((r) => !r.taken).length;

  return (
    <>
      <div className="mb-10">
        <AvailabilityBar />
      </div>
      <div className="-mx-5 overflow-x-auto px-5">
        <div role="tablist" aria-label="Room type" className="flex w-max gap-2">
          {CATEGORIES.map((c) => (
            <button
              key={c}
              role="tab"
              aria-selected={cat === c}
              onClick={() => setCat(c)}
              className={`pressable min-h-12 rounded-full px-5 text-[15px] font-medium transition-colors ${
                cat === c ? "bg-ink text-white shadow-card" : "border border-line bg-white/80 text-slate hover:border-gold/50 hover:text-ink"
              }`}
            >
              {c === "Apartment" ? "Apartments" : c}
            </button>
          ))}
        </div>
      </div>
      <p className="mt-4 text-sm text-slate" aria-live="polite">
        {dated && timed
          ? `${free} of ${rows.length} room${rows.length === 1 ? "" : "s"} free from ${fmtDate(b.checkIn, "day")} to ${fmtDate(b.checkOut, "day")} at your chosen times`
          : dated
            ? `Rooms booked for those nights are marked unavailable. Add your arrival and departure times above for exact availability — check-in and checkout can be at any time, with a 2-hour housekeeping gap between guests.`
            : `${rows.length} room${rows.length === 1 ? "" : "s"}. Choose your dates and times above to see which are free.`}
      </p>
      <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {rows.map(({ room, summary, taken }, i) => (
          <RoomCard key={room.id} room={room} summary={summary} taken={taken} priority={i < 3} />
        ))}
      </div>
    </>
  );
}
