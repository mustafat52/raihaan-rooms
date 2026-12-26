import type { Metadata } from "next";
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
      <header className="border-b border-[#d9d1bf] pb-4">
        <h1 className="text-[1.65rem] leading-tight">
          Coming up {total > 0 && <span className="ml-1 text-base font-semibold tabular-nums text-[#7a7e72]">{total}</span>}
        </h1>
        <p className="mt-1 text-sm text-[#5f6459]">Arrivals for the next 10 days, with the room for each.</p>
      </header>
      {!any && (
        <div className="mt-5">
          <EmptyState title="No arrivals coming up" text="There are no confirmed arrivals in the next 10 days. New bookings will show here, grouped by day." />
        </div>
      )}
      {days.map((d) =>
        by(d).length === 0 ? null : (
          <section key={d} className="mt-7">
            <h2 className="mb-2.5 text-lg">
              {d === addDays(today, 1) ? "Tomorrow" : fmtDate(d, "day")}
              {d === addDays(today, 1) && <span className="ml-2 text-sm font-medium text-[#5f6459]">{fmtDate(d, "day")}</span>}
              <span className="ml-2 text-sm font-semibold tabular-nums text-[#7a7e72]">{by(d).length}</span>
            </h2>
            <div className="ops-register">{by(d).map((r) => <StayCard key={r.booking.id} row={r} roomNames={names} focus="arrival" />)}</div>
          </section>
        ),
      )}
    </>
  );
}
