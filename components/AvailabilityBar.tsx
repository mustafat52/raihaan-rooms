"use client";

import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { useBooking } from "@/lib/booking-context";
import { hijriLabel, nightsBetween, todayISO } from "@/lib/hijri";
import StayTypeSwitch from "./StayTypeSwitch";

// One joined bar: three sections split by thin dividers, with a round action button.
const section =
  "block rounded-2xl px-5 py-3 transition-colors hover:bg-sand-2 focus-within:bg-sand-2 focus-within:ring-2 focus-within:ring-gold md:rounded-full";
const label = "block text-xs font-medium text-slate";
const control =
  "mt-0.5 block h-7 min-h-0 w-full bg-transparent p-0 text-base font-medium text-ink outline-none [&::-webkit-calendar-picker-indicator]:opacity-50";
const divider = "hidden h-9 w-px bg-line md:block";

export default function AvailabilityBar() {
  const b = useBooking();
  const router = useRouter();
  const today = todayISO();
  const nights = nightsBetween(b.checkIn, b.checkOut);

  return (
    <div className="mx-auto max-w-5xl">
    <StayTypeSwitch className="mx-auto mb-3 max-w-xs" />
    <form
      onSubmit={(e) => {
        e.preventDefault();
        router.push("/rooms");
      }}
      className="grid gap-1 rounded-[2rem] border border-line bg-white p-2 shadow-[0_24px_60px_-30px_rgb(31_39_51/0.45)] md:grid-cols-[minmax(0,1fr)_auto_1fr_auto_0.8fr_auto] md:items-center md:rounded-full"
    >
      <label className={section}>
        <span className={label}>Check-in</span>
        <input
          type="date"
          min={today}
          value={b.checkIn}
          onChange={(e) => b.setCheckIn(e.target.value)}
          className={control}
        />
        <span className="block h-4 text-xs text-gold">{hijriLabel(b.checkIn)}</span>
      </label>

      <span className={divider} aria-hidden />

      {b.dayUse ? (
        <div className={section}>
          <span className={label}>Same day</span>
          <span className="mt-0.5 block h-7 text-base font-medium text-ink">3 to 12 hours</span>
          <span className="block h-4 text-xs text-gold">Pick the hours on the room page</span>
        </div>
      ) : (
      <label className={section}>
        <span className={label}>Check-out</span>
        <input
          type="date"
          min={b.checkIn || today}
          value={b.checkOut}
          onChange={(e) => b.setCheckOut(e.target.value)}
          className={control}
        />
        <span className="block h-4 text-xs text-gold">
          {hijriLabel(b.checkOut)}
          {nights > 0 && `${b.checkOut ? " · " : ""}${nights} night${nights === 1 ? "" : "s"}`}
        </span>
      </label>
      )}

      <span className={divider} aria-hidden />

      <label className={section}>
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

      <button
        type="submit"
        className="mt-1 flex min-h-14 items-center justify-center gap-2 rounded-full bg-ink px-7 font-medium text-white transition-colors hover:bg-slate md:ml-1 md:mt-0"
      >
        <Search size={18} aria-hidden /> See rooms
      </button>
    </form>
    </div>
  );
}
