import Link from "next/link";
import { MessageCircle } from "lucide-react";
import type { Booking } from "@/lib/types";
import { datePart, diffDays, fmtDate, fmtTime, timePart } from "@/lib/time";
import { fatemiLabel } from "@/lib/fatemi";
import { replyText, waLink } from "@/lib/admin-utils";
import { StatusBadge } from "./Bits";

export default function BookingRow({
  booking: b,
  roomNames,
  reply = false,
}: {
  booking: Booking;
  roomNames: string[];
  reply?: boolean;
}) {
  const nights = Math.max(1, diffDays(datePart(b.start), datePart(b.end)));
  return (
    <div className="flex items-stretch gap-2">
      <Link
        href={`/admin/bookings/${b.id}`}
        className="min-w-0 flex-1 rounded-2xl border border-line bg-white p-4 hover:bg-sand-2"
      >
        <div className="flex items-start justify-between gap-3">
          <p className="truncate font-medium">{b.name}</p>
          <StatusBadge status={b.status} />
        </div>
        <p className="mt-0.5 truncate text-sm text-slate">{roomNames.length ? roomNames.join(", ") : "Room to be allotted"}</p>
        <p className="mt-2 text-sm">
          {fmtDate(datePart(b.start), "day")}, {fmtTime(timePart(b.start))} to {fmtDate(datePart(b.end), "day")}
          <span className="text-slate">
            {" "}
            · {nights} night{nights === 1 ? "" : "s"}
          </span>
        </p>
        <p className="text-xs text-gold">{fatemiLabel(datePart(b.start))}</p>
      </Link>
      {reply && b.phone && (
        <a
          href={waLink(b.phone, replyText(b, roomNames))}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Reply to ${b.name} on WhatsApp`}
          className="grid w-14 shrink-0 place-items-center rounded-2xl bg-palm text-white hover:opacity-90"
        >
          <MessageCircle size={22} aria-hidden />
        </a>
      )}
    </div>
  );
}
