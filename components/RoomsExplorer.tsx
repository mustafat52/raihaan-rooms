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

  // House order always (Ground, 3rd, 5th, Dummas last): a taken room keeps
  // its place and is marked unavailable, it is not pushed to the end.
  const rows = useMemo(
    () =>
      list.map((r) => ({ room: r, summary: priceSummary(r.id, r.rate, rules, today), taken: dated && roomAvailability(busy, r.id, b.checkIn, b.checkOut, b.arrival, b.departure) === "busy" })),
    [list, rules, busy, dated, b.checkIn, b.checkOut, b.arrival, b.departure, today],
  );
  const free = rows.filter((r) => !r.taken).length;

  return (
    <>
      <div className="mb-8 md:mb-10">
        <AvailabilityBar />
      </div>
      <div className="-mx-5 overflow-x-auto px-5 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <div role="tablist" aria-label="Room type" className="flex w-max gap-2">
          {CATEGORIES.map((c) => (
            <button
              key={c}
              role="tab"
              aria-selected={cat === c}
              onClick={() => setCat(c)}
              className={`pressable min-h-11 whitespace-nowrap rounded-full px-4 text-sm font-medium transition-colors md:min-h-12 md:px-5 md:text-[15px] ${
                cat === c ? "bg-ink text-white shadow-card" : "border border-line bg-white/80 text-slate hover:border-gold/50 hover:text-ink"
              }`}
            >
              {c === "Apartment" ? "Apartments" : c}
            </button>
          ))}
        </div>
      </div>
      <p className="mt-3 text-[15px] leading-relaxed text-slate md:mt-4 md:text-sm" aria-live="polite">
        {dated && timed
          ? `${free} of ${rows.length} room${rows.length === 1 ? "" : "s"} free from ${fmtDate(b.checkIn, "day")} to ${fmtDate(b.checkOut, "day")} at your chosen times`
          : dated
            ? `Rooms booked for those nights are marked unavailable. Add your arrival and departure times above for exact availability — check-in and checkout can be at any time, with a 2-hour housekeeping gap between guests.`
            : `${rows.length} room${rows.length === 1 ? "" : "s"}. Choose your dates and times above to see which are free.`}
      </p>
      <div className="mt-8 grid gap-8 sm:grid-cols-2 sm:gap-6 lg:grid-cols-3 md:mt-10">
        {rows.map(({ room, summary, taken }, i) => (
          <RoomCard key={room.id} room={room} summary={summary} taken={taken} priority={i < 3} />
        ))}
      </div>
    </>
  );
}
