import Link from "next/link";
import { ChevronRight, Users } from "lucide-react";
import type { StayRow } from "@/lib/staff-data";
import { phase } from "@/lib/staff-data";
import { fmtDate, fmtTime, datePart, timePart } from "@/lib/time";

/** One booking in a staff list. `focus` says which time to lead with. */
export default function StayCard({ row, roomNames, focus, showDate = false }: { row: StayRow; roomNames: Record<string, string>; focus: "arrival" | "departure"; showDate?: boolean }) {
  const { booking: b, stay } = row;
  const p = phase(row);
  const dt = focus === "arrival" ? b.start : b.end;
  const people = b.adults + b.children;
  const recorded = stay?.guests.length ?? 0;
  const status =
    p === "left" ? { t: `Left ${fmtTime(timePart(stay!.departedAt!))}`, c: "bg-sand text-slate" }
    : p === "in" ? { t: `Arrived ${fmtTime(timePart(stay!.arrivedAt!))}`, c: "bg-palm-soft text-palm" }
    : { t: "Not arrived", c: "bg-amber-soft text-[#7a5a14]" };

  return (
    <Link href={`/staff/booking/${b.id}`} className="flex items-stretch gap-4 rounded-2xl border border-line bg-white p-4 active:bg-sand-2">
      <div className="w-16 shrink-0 border-r border-line pr-3 text-center">
        <p className="font-display text-2xl leading-none">{fmtTime(timePart(dt)).split(" ")[0]}</p>
        <p className="text-xs font-medium text-slate">{fmtTime(timePart(dt)).split(" ")[1]}</p>
        <p className="mt-1.5 text-xs text-slate">{showDate ? fmtDate(datePart(dt), "day") : focus === "arrival" ? "arrives" : "leaves"}</p>
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <p className="truncate text-lg font-medium">{b.name}</p>
          <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ${status.c}`}>{status.t}</span>
        </div>
        <p className="mt-0.5 text-[15px]">
          {b.rooms.map((r) => roomNames[r.roomId] ?? r.roomId).join(", ")}
        </p>
        <p className="mt-1 flex items-center gap-1.5 text-sm text-slate">
          <Users size={15} aria-hidden /> {people} {people === 1 ? "guest" : "guests"}
          <span aria-hidden>·</span>
          <span className={recorded < people && p !== "left" ? "text-rust" : ""}>{recorded} recorded</span>
        </p>
      </div>
      <ChevronRight size={18} className="my-auto shrink-0 text-slate" aria-hidden />
    </Link>
  );
}
