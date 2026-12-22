import type { Metadata } from "next";
import { getRooms } from "@/lib/data";
import { getStaffRows, phase } from "@/lib/staff-data";
import StayCard from "@/components/staff/StayCard";

export const metadata: Metadata = { title: "In house" };
export const dynamic = "force-dynamic";

export default async function InHouse() {
  const [{ rows }, rooms] = await Promise.all([getStaffRows(), getRooms()]);
  const names = Object.fromEntries(rooms.map((r) => [r.id, r.name]));
  const list = rows.filter((r) => phase(r) === "in").sort((a, b) => a.booking.end.localeCompare(b.booking.end));
  return (
    <>
      <h1 className="text-4xl">In house</h1>
      <p className="text-slate">Guests who have arrived and not yet left, soonest departure first.</p>
      <div className="mt-6 space-y-2.5">
        {list.length === 0 ? <p className="rounded-2xl border border-dashed border-line px-4 py-8 text-center text-slate">Nobody is staying right now.</p> : list.map((r) => <StayCard key={r.booking.id} row={r} roomNames={names} focus="departure" showDate />)}
      </div>
    </>
  );
}
