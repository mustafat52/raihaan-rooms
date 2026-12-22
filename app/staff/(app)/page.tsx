import type { Metadata } from "next";
import { getRooms } from "@/lib/data";
import { fmtDate } from "@/lib/time";
import { datePart } from "@/lib/time";
import { getStaffRows, phase } from "@/lib/staff-data";
import StayCard from "@/components/staff/StayCard";

export const metadata: Metadata = { title: "Today" };
export const dynamic = "force-dynamic";

function Section({ title, count, children }: { title: string; count: number; children: React.ReactNode }) {
  return (
    <section className="mt-8">
      <h2 className="mb-3 flex items-baseline gap-2 text-2xl">{title} <span className="font-sans text-base text-slate">{count}</span></h2>
      <div className="space-y-2.5">{children}</div>
    </section>
  );
}
const Empty = ({ t }: { t: string }) => <p className="rounded-2xl border border-dashed border-line px-4 py-6 text-center text-slate">{t}</p>;

export default async function StaffToday() {
  const [{ rows, today }, rooms] = await Promise.all([getStaffRows(), getRooms()]);
  const names = Object.fromEntries(rooms.map((r) => [r.id, r.name]));

  const arriving = rows.filter((r) => datePart(r.booking.start) === today).sort((a, b) => a.booking.start.localeCompare(b.booking.start));
  const leaving = rows.filter((r) => datePart(r.booking.end) === today && phase(r) !== "coming").sort((a, b) => a.booking.end.localeCompare(b.booking.end));
  // Things that slipped: arrival never recorded, or guests past their departure day still marked as in the rooms.
  const late = [
    ...rows.filter((r) => datePart(r.booking.start) < today && datePart(r.booking.end) >= today && phase(r) === "coming").map((row) => ({ row, focus: "arrival" as const })),
    ...rows.filter((r) => datePart(r.booking.end) < today && phase(r) === "in").map((row) => ({ row, focus: "departure" as const })),
  ];

  return (
    <>
      <h1 className="text-4xl">Today</h1>
      <p className="text-slate">{fmtDate(today, "long")}</p>

      {late.length > 0 && (
        <Section title="Needs attention" count={late.length}>
          {late.map(({ row, focus }) => (
            <StayCard key={row.booking.id} row={row} roomNames={names} focus={focus} showDate />
          ))}
        </Section>
      )}

      <Section title="Arriving today" count={arriving.length}>
        {arriving.length === 0 ? <Empty t="No arrivals today." /> : arriving.map((r) => <StayCard key={r.booking.id} row={r} roomNames={names} focus="arrival" />)}
      </Section>

      <Section title="Leaving today" count={leaving.length}>
        {leaving.length === 0 ? <Empty t="Nobody is due to leave today." /> : leaving.map((r) => <StayCard key={r.booking.id} row={r} roomNames={names} focus="departure" />)}
      </Section>
    </>
  );
}
