import type { Metadata } from "next";
import { CalendarDays } from "lucide-react";
import { getRooms } from "@/lib/data";
import { addDays, datePart, fmtDate } from "@/lib/time";
import { getStaffRows } from "@/lib/staff-data";
import StayCard from "@/components/staff/StayCard";
import { EmptyState } from "@/components/admin/Bits";

export const metadata: Metadata = { title: "Coming up" };
export const dynamic = "force-dynamic";

export default async function Upcoming() {
  const [{ rows, today }, rooms] = await Promise.all([getStaffRows(), getRooms()]);
  const names = Object.fromEntries(rooms.map((r) => [r.id, r.name]));
  const days = Array.from({ length: 10 }, (_, i) => addDays(today, i + 1));
  const by = (d: string) => rows.filter((r) => datePart(r.booking.start) === d).sort((a, b) => a.booking.start.localeCompare(b.booking.start));
  const any = days.some((d) => by(d).length > 0);
  const total = days.reduce((sum, d) => sum + by(d).length, 0);

  return (
    <>
      <header>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gold">Next 10 days</p>
        <div className="mt-1.5 flex items-center gap-3">
          <h1 className="text-4xl sm:text-5xl">Coming up</h1>
          {total > 0 && (
            <span className="rounded-full bg-sand px-2.5 py-1 text-sm font-semibold leading-none tabular-nums text-ink">{total}</span>
          )}
        </div>
        <p className="mt-2 max-w-md leading-relaxed text-slate">Arrivals for the next 10 days, with the room for each.</p>
      </header>
      {!any && (
        <div className="mt-8">
          <EmptyState title="No arrivals coming up" text="There are no confirmed arrivals in the next 10 days. New bookings will show here, grouped by day." />
        </div>
      )}
      {days.map((d) =>
        by(d).length === 0 ? null : (
          <section key={d} className="mt-9">
            <div className="mb-3.5 flex items-center gap-2.5">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-sand-2 text-gold ring-1 ring-line">
                <CalendarDays size={18} aria-hidden />
              </span>
              <h2 className="text-[1.65rem] leading-none">{d === addDays(today, 1) ? "Tomorrow" : fmtDate(d, "day")}</h2>
              {d === addDays(today, 1) && <span className="text-sm font-medium text-slate">{fmtDate(d, "day")}</span>}
              <span className="rounded-full bg-sand px-2.5 py-1 text-sm font-semibold leading-none tabular-nums text-ink">{by(d).length}</span>
            </div>
            <div className="space-y-3">{by(d).map((r) => <StayCard key={r.booking.id} row={r} roomNames={names} focus="arrival" />)}</div>
          </section>
        ),
      )}
    </>
  );
}
