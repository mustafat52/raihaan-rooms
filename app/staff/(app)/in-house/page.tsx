import type { Metadata } from "next";
import { BedDouble } from "lucide-react";
import { getRooms } from "@/lib/data";
import { getStaffRows, phase } from "@/lib/staff-data";
import StayCard from "@/components/staff/StayCard";
import { EmptyState } from "@/components/admin/Bits";

export const metadata: Metadata = { title: "In house" };
export const dynamic = "force-dynamic";

export default async function InHouse() {
  const [{ rows }, rooms] = await Promise.all([getStaffRows(), getRooms()]);
  const names = Object.fromEntries(rooms.map((r) => [r.id, r.name]));
  const list = rows.filter((r) => phase(r) === "in").sort((a, b) => a.booking.end.localeCompare(b.booking.end));
  return (
    <>
      <header>
        <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.18em] text-gold">
          <BedDouble size={14} aria-hidden /> Currently staying
        </p>
        <div className="mt-1.5 flex items-center gap-3">
          <h1 className="text-4xl sm:text-5xl">In house</h1>
          <span className="rounded-full bg-sand px-2.5 py-1 text-sm font-semibold leading-none tabular-nums text-ink">{list.length}</span>
        </div>
        <p className="mt-2 max-w-md leading-relaxed text-slate">Guests who have arrived and not yet left, soonest departure first.</p>
      </header>
      <div className="mt-7 space-y-3">
        {list.length === 0 ? (
          <EmptyState title="Nobody in house" text="Guests who have arrived and not yet left will appear here, soonest departure first." />
        ) : (
          list.map((r) => <StayCard key={r.booking.id} row={r} roomNames={names} focus="departure" showDate />)
        )}
      </div>
    </>
  );
}
