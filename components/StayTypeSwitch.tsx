"use client";

import { useBooking } from "@/lib/booking-context";

/** Overnight or a few hours on one day. Shared by the search bar, the room panel and the request form. */
export default function StayTypeSwitch({ tone = "light", className = "" }: { tone?: "light" | "dark"; className?: string }) {
  const b = useBooking();
  const frame = tone === "dark" ? "bg-white/10" : "bg-sand";
  const on = tone === "dark" ? "bg-brass text-ink" : "bg-ink text-white";
  const off = tone === "dark" ? "text-white/80 hover:bg-white/10" : "text-slate hover:bg-white/70";
  const opt = (active: boolean) =>
    `min-h-10 flex-1 rounded-full px-3 text-sm font-medium transition-colors ${active ? on : off}`;
  return (
    <div role="group" aria-label="Type of stay" className={`flex gap-1 rounded-full p-1 ${frame} ${className}`}>
      <button type="button" aria-pressed={!b.dayUse} onClick={() => b.dayUse && b.setDayUse(false)} className={opt(!b.dayUse)}>
        Overnight
      </button>
      <button type="button" aria-pressed={b.dayUse} onClick={() => !b.dayUse && b.setDayUse(true)} className={opt(b.dayUse)}>
        Day use
      </button>
    </div>
  );
}
