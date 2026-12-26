import Link from "next/link";
import { BedDouble, CalendarDays, MessageCircle } from "lucide-react";
import type { Booking } from "@/lib/types";
import { datePart, diffDays, fmtDate, fmtTime, timePart } from "@/lib/time";
import { fatemiLabel } from "@/lib/fatemi";
import { replyText, waLink } from "@/lib/admin-utils";
import { StatusBadge } from "./Bits";

const ACCENT = {
  pending: "bg-brass",
  confirmed: "bg-palm",
  cancelled: "bg-line",
} as const;

export default function BookingRow({
  booking: b,
  roomNames,
  reply = false,
  received,
}: {
  booking: Booking;
  roomNames: string[];
  reply?: boolean;
  received?: number;
}) {
  const nights = Math.max(1, diffDays(datePart(b.start), datePart(b.end)));
  return (
    <div className="flex items-stretch gap-2">
      <Link
        href={`/admin/bookings/${b.id}`}
        className="relative min-w-0 flex-1 overflow-hidden rounded-3xl border border-line bg-gradient-to-b from-white to-[#fdfbf7] p-4 pl-5 shadow-card transition hover:-translate-y-0.5 hover:shadow-raised active:translate-y-0 active:scale-[0.99]"
      >
        <span className={`absolute inset-y-0 left-0 w-1.5 ${ACCENT[b.status]}`} aria-hidden />
        <div className="flex items-start justify-between gap-3">
          <p className="truncate font-semibold tracking-tight">{b.name}</p>
          <StatusBadge status={b.status} />
        </div>
        <p className="mt-1 flex items-center gap-1.5 truncate text-sm text-slate">
          <BedDouble size={15} className="shrink-0 text-gold" aria-hidden />
          <span className="truncate">{roomNames.length ? roomNames.join(", ") : "Room to be allotted"}</span>
        </p>
        <p className="mt-2.5 flex items-center gap-1.5 text-sm">
          <CalendarDays size={15} className="shrink-0 text-slate" aria-hidden />
          <span className="truncate">
            {fmtDate(datePart(b.start), "day")}, {fmtTime(timePart(b.start))} to {fmtDate(datePart(b.end), "day")}
            <span className="text-slate">
              {" "}
              · {nights} night{nights === 1 ? "" : "s"}
            </span>
          </span>
        </p>
        <p className="mt-0.5 pl-[1.375rem] text-xs text-gold">{fatemiLabel(datePart(b.start))}</p>
      </Link>
      {reply && b.phone && (
        <a
          href={waLink(b.phone, replyText(b, roomNames, received ?? b.advance))}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Reply to ${b.name} on WhatsApp`}
          className="grid w-14 shrink-0 place-items-center rounded-3xl bg-gradient-to-b from-[#4a6f50] to-palm text-white shadow-card transition hover:-translate-y-0.5 hover:shadow-raised active:translate-y-0 active:scale-[0.97]"
        >
          <MessageCircle size={22} aria-hidden />
        </a>
      )}
    </div>
  );
}
