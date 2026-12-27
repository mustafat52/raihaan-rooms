import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { StayRow } from "@/lib/staff-data";
import { phase } from "@/lib/staff-data";
import { fmtDate, fmtTime, datePart, timePart } from "@/lib/time";
import { paymentLine } from "@/lib/payments";

/** One job in the staff queue: room first, then guest, time and the action. */
export default function StayCard({
  row,
  roomNames,
  focus,
  showDate = false,
  quick,
}: {
  row: StayRow;
  roomNames: Record<string, string>;
  focus: "arrival" | "departure";
  showDate?: boolean;
  quick?: React.ReactNode;
}) {
  const { booking: b, stay } = row;
  const p = phase(row);
  const dt = focus === "arrival" ? b.start : b.end;
  const people = b.adults + b.children;
  const recorded = stay?.guests.length ?? 0;
  const rooms = b.rooms.map((r) => (roomNames[r.roomId] ?? r.roomId).replace(/^Room\s+/i, ""));
  const status =
    p === "left"
      ? { t: `Left ${fmtTime(timePart(stay!.departedAt!))}`, c: "text-[#5f6459]" }
      : p === "in"
        ? { t: `Arrived ${fmtTime(timePart(stay!.arrivedAt!))}`, c: "text-[#3d5c40]" }
        : { t: "Not arrived", c: "text-[#7c5a12]" };

  return (
    <div className="ops-row bg-[#fffdf7]">
      <Link href={`/staff/booking/${b.id}`} className="grid grid-cols-[5.6rem_minmax(0,1fr)_auto] items-center gap-x-3 px-4 py-3.5 active:bg-[#faf6ea] sm:grid-cols-[8rem_minmax(0,1fr)_auto]">
        <span className="min-w-0">
          <span className="block truncate text-xl font-bold leading-tight tracking-tight">{rooms.join(", ") || "—"}</span>
          <span className="mt-0.5 block text-xs font-semibold uppercase tracking-[0.08em] text-[#7a7e72]">
            {rooms.length === 1 ? "Room" : "Rooms"}
          </span>
        </span>
        <span className="min-w-0">
          <span className="block truncate text-[1.05rem] font-semibold leading-snug">{b.name}</span>
          <span className="mt-0.5 block text-sm leading-snug text-[#5f6459]">
            {focus === "arrival" ? "Arrives" : "Leaves"} {showDate ? `${fmtDate(datePart(dt), "day")} ` : ""}
            <b className="font-semibold text-[#22251f]">{fmtTime(timePart(dt))}</b>
            {" · "}{people} guest{people === 1 ? "" : "s"}
            {" · "}
            <span className={recorded < people && p !== "left" ? "font-semibold text-[#8f3d31]" : ""}>
              {recorded} of {people} recorded
            </span>
          </span>
          <span className={`ops-status mt-1.5 ${status.c}`}>{status.t}</span>
          <span className={`mt-1 block text-sm leading-snug tabular-nums ${row.payment.balance ? "font-semibold text-[#8f3d31]" : "text-[#5f6459]"}`}>
            {paymentLine(row.payment)}
          </span>
        </span>
        <ChevronRight size={20} aria-hidden className="shrink-0 text-[#7a7e72]" />
      </Link>
      {quick && (
        <div className="flex items-center justify-between gap-3 border-t border-[#e3dbc8] bg-[#faf6ea] px-4 py-2.5">
          <span className="text-sm font-medium text-[#5f6459]">
            {focus === "arrival" ? "Guest at the desk?" : "Guest has left?"}
          </span>
          {quick}
        </div>
      )}
    </div>
  );
}
