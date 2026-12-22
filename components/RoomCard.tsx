"use client";

import Link from "next/link";
import { BedDouble, Check, CookingPot, Plus, Snowflake, Tv, Users } from "lucide-react";
import type { Room } from "@/lib/rooms";
import type { PriceSummary } from "@/lib/public-pricing";
import { useBooking } from "@/lib/booking-context";
import Cover from "./Cover";
import PriceTag from "./PriceTag";

// One line of the room register: door plate, name and facts, rate, and the add button.
export default function RoomCard({ room, summary, taken }: { room: Room; summary: PriceSummary; taken: boolean }) {
  const { selected, toggleRoom } = useBooking();
  const on = selected.includes(room.id);

  return (
    <article className={`grid grid-cols-[5.5rem_1fr] items-center gap-x-5 gap-y-4 py-6 md:grid-cols-[6.5rem_1fr_auto_11rem] md:gap-x-8 ${on ? "bg-amber-soft/60 md:-mx-4 md:px-4" : ""} ${taken ? "opacity-70" : ""}`}>
      <Link href={`/rooms/${room.id}`} aria-label={`View ${room.name}`} className="row-span-1 block">
        <Cover room={room} className={`aspect-[4/5] w-full ${taken ? "grayscale" : ""}`} />
      </Link>

      <div className="min-w-0">
        <p className="text-sm text-gold">{room.typeLabel}</p>
        <h3 className="text-2xl md:text-3xl">
          <Link href={`/rooms/${room.id}`} className="underline-offset-4 hover:underline">
            {room.name}
          </Link>
        </h3>
        <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate">
          <li className="flex items-center gap-1.5"><Users size={14} aria-hidden /> {room.sleeps}</li>
          <li className="flex items-center gap-1.5"><BedDouble size={14} aria-hidden /> {room.beds}</li>
          {room.ac && <li className="flex items-center gap-1.5"><Snowflake size={14} aria-hidden /> AC</li>}
          {room.kitchen && <li className="flex items-center gap-1.5"><CookingPot size={14} aria-hidden /> Kitchen</li>}
          {room.tv && <li className="flex items-center gap-1.5"><Tv size={14} aria-hidden /> TV</li>}
        </ul>
      </div>

      <div className="col-span-2 flex items-center justify-between gap-3 md:contents">
        <div className="md:text-right">
          <PriceTag summary={summary} />
        </div>
        {taken ? (
          <p className="flex min-h-11 min-w-36 items-center justify-center rounded-full border border-line px-4 text-center text-sm text-slate">
            Booked for these dates
          </p>
        ) : (
          <button
            onClick={() => toggleRoom(room.id)}
            aria-pressed={on}
            className={`flex min-h-11 min-w-36 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-5 text-sm font-semibold transition-colors ${
              on ? "bg-palm text-white" : "bg-ink text-white hover:bg-navy-2"
            }`}
          >
            {on ? (
              <>
                <Check size={16} aria-hidden /> In your request
              </>
            ) : (
              <>
                <Plus size={16} aria-hidden /> Add to request
              </>
            )}
          </button>
        )}
      </div>
    </article>
  );
}
