import Link from "next/link";
import { ChevronRight, ClipboardCheck, DoorOpen, Users } from "lucide-react";
import type { StayRow } from "@/lib/staff-data";
import { phase } from "@/lib/staff-data";
import { fmtDate, fmtTime, datePart, timePart } from "@/lib/time";

/** One booking in a staff list. `focus` says which time to lead with. */
export default function StayCard({ row, roomNames, focus, showDate = false, quick }: { row: StayRow; roomNames: Record<string, string>; focus: "arrival" | "departure"; showDate?: boolean; quick?: React.ReactNode }) {
  const { booking: b, stay } = row;
  const p = phase(row);
  const dt = focus === "arrival" ? b.start : b.end;
  const people = b.adults + b.children;
  const recorded = stay?.guests.length ?? 0;
  const status =
    p === "left" ? { t: `Left ${fmtTime(timePart(stay!.departedAt!))}`, c: "bg-sand text-slate", dot: "bg-slate" }
    : p === "in" ? { t: `Arrived ${fmtTime(timePart(stay!.arrivedAt!))}`, c: "bg-palm-soft text-palm", dot: "bg-palm" }
    : { t: "Not arrived", c: "bg-amber-soft text-[#7a5a14]", dot: "bg-[#b07d1e]" };
  const recordedPill =
    p === "left"
      ? "bg-sand text-slate"
      : recorded < people
        ? "bg-rust-soft text-rust"
        : "bg-palm-soft text-palm";

  return (
    <div className="group overflow-hidden rounded-3xl border border-line bg-white shadow-card transition duration-200 hover:-translate-y-px hover:shadow-raised active:translate-y-0">
      <Link href={`/staff/booking/${b.id}`} className="flex items-stretch transition-colors active:bg-sand-2/60">
        <div className="flex w-[4.75rem] shrink-0 flex-col items-center justify-center border-r border-brass/40 bg-gradient-to-b from-sand-2 to-sand/70 px-2 py-4 text-center">
          <p className="font-display text-[1.65rem] leading-none tabular-nums">{fmtTime(timePart(dt)).split(" ")[0]}</p>
          <p className="mt-1 text-[0.6875rem] font-bold uppercase tracking-[0.14em] text-gold">{fmtTime(timePart(dt)).split(" ")[1]}</p>
          <span aria-hidden className="my-2 h-px w-6 bg-brass/70" />
          <p className="text-xs font-medium leading-tight text-slate">{showDate ? fmtDate(datePart(dt), "day") : focus === "arrival" ? "arrives" : "leaves"}</p>
        </div>
        <div className="min-w-0 flex-1 px-4 py-4">
          <div className="flex items-start justify-between gap-2">
            <p className="truncate text-lg font-semibold leading-snug">{b.name}</p>
            <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${status.c}`}>
              <span aria-hidden className={`h-1.5 w-1.5 shrink-0 rounded-full ${status.dot}`} />
              {status.t}
            </span>
          </div>
          <p className="mt-1 flex items-center gap-1.5 text-[15px] font-medium leading-snug text-ink/85">
            <DoorOpen size={15} aria-hidden className="shrink-0 text-gold" />
            <span>{b.rooms.map((r) => roomNames[r.roomId] ?? r.roomId).join(", ")}</span>
          </p>
          <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1.5 text-sm text-slate">
            <span className="inline-flex items-center gap-1.5">
              <Users size={15} aria-hidden className="shrink-0" /> {people} {people === 1 ? "guest" : "guests"}
            </span>
            <span aria-hidden>·</span>
            <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold ${recordedPill}`}>
              {recorded < people && p !== "left" ? `${recorded} of ${people} recorded` : `${recorded} recorded`}
            </span>
          </p>
        </div>
        <span
          aria-hidden
          className="mr-3 grid h-8 w-8 shrink-0 place-items-center self-center rounded-full bg-sand-2 text-slate transition-colors group-hover:bg-sand group-hover:text-ink"
        >
          <ChevronRight size={17} aria-hidden />
        </span>
      </Link>
      {quick && (
        <div className="flex items-center justify-between gap-3 border-t border-line/80 bg-sand-2/60 px-4 py-3">
          <span className="inline-flex items-center gap-1.5 text-sm font-medium text-slate">
            <ClipboardCheck size={15} aria-hidden className="text-gold" /> Quick action
          </span>
          {quick}
        </div>
      )}
    </div>
  );
}
