"use client";

import Link from "next/link";
import { BedDouble, Camera, Check, CookingPot, Plus, Snowflake, Tv, Users } from "lucide-react";
import type { Room } from "@/lib/rooms";
import type { PriceSummary } from "@/lib/public-pricing";
import { useBooking } from "@/lib/booking-context";
import Cover from "./Cover";
import Photo from "./Photo";
import PriceTag from "./PriceTag";

const SIZES = "(min-width: 1024px) 400px, (min-width: 640px) 50vw, 92vw";

// A room as a photograph first: the arch-topped frame, a second photo on hover, then the facts, rate and add button.
export default function RoomCard({ room, summary, taken, priority = false }: { room: Room; summary: PriceSummary; taken: boolean; priority?: boolean }) {
  const { selected, toggleRoom } = useBooking();
  const on = selected.includes(room.id);
  const [first, second] = room.images;

  return (
    <article className="group flex flex-col rounded-[1.5rem] border border-line/70 bg-[#fffdf7] p-2.5 pb-5 shadow-card transition duration-300 hover:-translate-y-1 hover:shadow-raised md:rounded-[2rem] md:bg-gradient-to-b md:from-white md:to-[#fdfbf6] md:p-3 md:pb-5">
      <Link
        href={`/rooms/${room.id}`}
        aria-label={`View ${room.name}`}
        className="relative block aspect-[4/3] overflow-hidden rounded-[1.15rem] bg-ink md:aspect-[4/5] md:rounded-b-[1.6rem] md:rounded-t-[999px] md:shadow-card"
      >
        {first ? (
          <>
            <Photo src={first} alt="" sizes={SIZES} quality={78} priority={priority} className={`object-cover object-[50%_72%] transition-transform duration-700 group-hover:scale-105 ${taken ? "grayscale" : ""}`} />
            {second && (
              <span className="absolute inset-0 opacity-0 transition-opacity duration-500 group-hover:opacity-100 max-md:hidden">
                <Photo src={second} alt="" sizes={SIZES} className={`object-cover object-[50%_72%] ${taken ? "grayscale" : ""}`} />
              </span>
            )}
          </>
        ) : (
          <Cover room={room} className="absolute inset-0 h-full w-full" />
        )}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-deep/40 via-transparent to-transparent md:from-deep/55" aria-hidden />
        {room.images.length > 1 && (
          <span className="absolute bottom-3 left-3 flex items-center gap-1.5 rounded-full bg-deep/80 px-3 py-1.5 text-xs text-white md:bottom-5 md:left-1/2 md:-translate-x-1/2">
            <Camera size={14} aria-hidden /> {room.images.length} photos
          </span>
        )}
        {on && (
          <span className="absolute right-3 top-3 grid size-9 place-items-center rounded-full bg-palm text-white shadow md:right-[18%] md:top-[14%]" aria-label="In your request">
            <Check size={18} aria-hidden />
          </span>
        )}
        {taken && (
          <span className="absolute inset-x-0 top-4 mx-auto w-fit rounded-full border border-white/25 bg-deep/85 px-4 py-1.5 text-sm font-semibold text-white md:top-[22%]">Unavailable for your dates/times</span>
        )}
      </Link>

      <div className="mt-4 flex flex-1 flex-col px-1.5 md:mt-5 md:px-2">
        <p className="eyebrow text-gold">{room.typeLabel}</p>
        <h3 className="mt-1.5 text-[1.65rem] leading-tight md:mt-2 md:text-[2rem]">
          <Link href={`/rooms/${room.id}`} className="underline-offset-4 hover:underline">
            {room.name}
          </Link>
        </h3>
        <ul className="mb-5 mt-2 flex flex-wrap gap-x-4 gap-y-1.5 text-[15px] text-slate md:text-sm">
          <li className="flex items-center gap-1.5"><Users size={14} aria-hidden /> Sleeps {room.sleeps}</li>
          <li className="flex items-center gap-1.5"><BedDouble size={14} aria-hidden /> {room.beds}</li>
          {room.ac && <li className="flex items-center gap-1.5"><Snowflake size={14} aria-hidden /> AC</li>}
          {room.kitchen && <li className="flex items-center gap-1.5"><CookingPot size={14} aria-hidden /> Kitchen</li>}
          {room.tv && <li className="flex items-center gap-1.5"><Tv size={14} aria-hidden /> TV</li>}
        </ul>

        <div className="mt-auto flex items-end justify-between gap-3 border-t border-line pt-4">
          <PriceTag summary={summary} />
          {taken ? (
            <Link href={`/rooms/${room.id}`} className="flex min-h-11 items-center rounded-full border border-line px-5 text-sm font-medium text-slate hover:bg-sand">
              See dates
            </Link>
          ) : (
            <button
              onClick={() => toggleRoom(room.id)}
              aria-pressed={on}
              className={`flex min-h-11 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-5 text-sm font-semibold transition-all active:scale-95 ${
                on ? "bg-palm text-white" : "bg-ink text-white shadow-card hover:bg-navy-2"
              }`}
            >
              {on ? <><Check size={16} aria-hidden /> Added</> : <><Plus size={16} aria-hidden /> Add</>}
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
