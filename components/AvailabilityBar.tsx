"use client";

import { usePathname, useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { useBooking } from "@/lib/booking-context";
import DateField from "./DateField";
import { hijriLabel, nightsBetween, todayISO } from "@/lib/hijri";

// One joined bar: three sections split by thin dividers, with a round action button.
const section =
  "block rounded-2xl bg-white/70 px-4 py-3 transition-colors focus-within:bg-white focus-within:ring-2 focus-within:ring-gold/70 md:rounded-full md:bg-transparent md:px-5 md:py-3.5 md:hover:bg-white/75";
const label = "block text-[11px] font-bold uppercase tracking-[0.16em] text-gold";
const control =
  "mt-0.5 h-7 min-h-0 w-full bg-transparent p-0 text-[15px] font-medium text-ink outline-none md:text-base";
const divider = "hidden h-9 w-px bg-line md:block";

export default function AvailabilityBar() {
  const b = useBooking();
  const router = useRouter();
  // On the rooms page the list below already follows the dates, so the bar has no button.
  const onRooms = usePathname() === "/rooms";
  const today = todayISO();
  const nights = nightsBetween(b.checkIn, b.checkOut);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        router.push("/rooms");
      }}
      className={`glass mx-auto grid max-w-6xl grid-cols-2 gap-2 rounded-[1.75rem] border border-line/80 p-2.5 ring-1 ring-brass/25 md:gap-1 md:border-white/70 md:p-2 ${onRooms ? "md:grid-cols-[minmax(0,1.15fr)_auto_minmax(0,1.15fr)_auto_0.75fr_auto_0.75fr_auto_0.8fr]" : "md:grid-cols-[minmax(0,1.15fr)_auto_minmax(0,1.15fr)_auto_0.75fr_auto_0.75fr_auto_0.8fr_auto]"} md:items-center md:rounded-full`}
    >
      <label className={section}>
        <span className={label}>Check-in</span>
        <DateField label="Check-in" value={b.checkIn} min={today} onChange={b.setCheckIn} className={control} showIcon={false} />
        <span className="block h-4 text-xs text-gold">{hijriLabel(b.checkIn)}</span>
      </label>

      <span className={divider} aria-hidden />

      <label className={section}>
        <span className={label}>Check-out</span>
        <DateField label="Check-out" value={b.checkOut} min={b.checkIn || today} rangeFrom={b.checkIn} onChange={b.setCheckOut} className={control} showIcon={false} />
        <span className="block h-4 text-xs text-gold">
          {hijriLabel(b.checkOut)}
          {nights > 0 && `${b.checkOut ? " · " : ""}${nights} night${nights === 1 ? "" : "s"}`}
        </span>
      </label>

      <span className={divider} aria-hidden />

      <label className={section}>
        <span className={label}>Arrival time</span>
        <input type="time" aria-label="Arrival time" value={b.arrival} onChange={(e) => b.setArrival(e.target.value)} className={control} />
        <span className="block h-4 text-xs text-gold">Any time</span>
      </label>

      <span className={divider} aria-hidden />

      <label className={section}>
        <span className={label}>Departure time</span>
        <input type="time" aria-label="Departure time" value={b.departure} onChange={(e) => b.setDeparture(e.target.value)} className={control} />
        <span className="block h-4 text-xs text-gold">Any time</span>
      </label>

      <span className={divider} aria-hidden />

      <label className={`${section} col-span-2 md:col-span-1`}>
        <span className={label}>Guests</span>
        <select
          value={b.adults}
          onChange={(e) => b.setAdults(Number(e.target.value))}
          className={`${control} cursor-pointer`}
        >
          {Array.from({ length: 12 }, (_, i) => i + 1).map((n) => (
            <option key={n} value={n}>
              {n} adult{n === 1 ? "" : "s"}
            </option>
          ))}
        </select>
        <span className="block h-4" />
      </label>

      {!onRooms && (
      <button
        type="submit"
        className="pressable col-span-2 flex min-h-[52px] items-center justify-center gap-2 rounded-full bg-ink px-8 font-semibold text-white shadow-raised hover:bg-navy-2 md:col-span-1 md:ml-1 md:min-h-14"
      >
        <Search size={18} aria-hidden /> See rooms
      </button>
      )}
    </form>
  );
}
