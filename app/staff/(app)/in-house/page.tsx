import type { Metadata } from "next";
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
      <header className="border-b border-[#d9d1bf] pb-4">
        <h1 className="text-[1.65rem] leading-tight">
          In house <span className="ml-1 text-base font-semibold tabular-nums text-[#7a7e72]">{list.length}</span>
        </h1>
        <p className="mt-1 text-sm text-[#5f6459]">Guests who have arrived and not yet left, soonest departure first.</p>
      </header>
      <div className="mt-5">
        {list.length === 0 ? (
          <EmptyState title="Nobody in house" text="Guests who have arrived and not yet left will appear here, soonest departure first." />
        ) : (
          <div className="ops-register">
            {list.map((r) => <StayCard key={r.booking.id} row={r} roomNames={names} focus="departure" showDate />)}
          </div>
        )}
      </div>
    </>
  );
}
