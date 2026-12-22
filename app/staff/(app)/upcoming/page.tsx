import type { Metadata } from "next";
import { getRooms } from "@/lib/data";
import { addDays, datePart, fmtDate } from "@/lib/time";
import { getStaffRows } from "@/lib/staff-data";
import StayCard from "@/components/staff/StayCard";

export const metadata: Metadata = { title: "Coming up" };
export const dynamic = "force-dynamic";

export default async function Upcoming() {
  const [{ rows, today }, rooms] = await Promise.all([getStaffRows(), getRooms()]);
  const names = Object.fromEntries(rooms.map((r) => [r.id, r.name]));
  const days = Array.from({ length: 10 }, (_, i) => addDays(today, i + 1));
  const by = (d: string) => rows.filter((r) => datePart(r.booking.start) === d).sort((a, b) => a.booking.start.localeCompare(b.booking.start));
  const any = days.some((d) => by(d).length > 0);

  return (
    <>
      <h1 className="text-4xl">Coming up</h1>
      <p className="text-slate">Arrivals for the next 10 days, with the room for each.</p>
      {!any && <p className="mt-8 rounded-2xl border border-dashed border-line px-4 py-8 text-center text-slate">No confirmed arrivals in the next 10 days.</p>}
      {days.map((d) =>
        by(d).length === 0 ? null : (
          <section key={d} className="mt-7">
            <h2 className="mb-3 text-2xl">{d === addDays(today, 1) ? "Tomorrow" : fmtDate(d, "day")}</h2>
            <div className="space-y-2.5">{by(d).map((r) => <StayCard key={r.booking.id} row={r} roomNames={names} focus="arrival" />)}</div>
          </section>
        ),
      )}
    </>
  );
}
