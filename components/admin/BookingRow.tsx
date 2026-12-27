import Link from "next/link";
import { MessageCircle } from "lucide-react";
import type { Booking } from "@/lib/types";
import { datePart, diffDays, fmtDate, fmtTime, timePart } from "@/lib/time";
import { fatemiLabel } from "@/lib/fatemi";
import { replyText, waLink } from "@/lib/admin-utils";
import { StatusBadge } from "./Bits";

/** One line in the booking register: room, guest, exact times, status. */
export default function BookingRow({
  booking: b,
  roomNames,
  reply = false,
  received,
  suggestion,
}: {
  booking: Booking;
  roomNames: string[];
  reply?: boolean;
  received?: number;
  /** For transit requests: "Suggested: 302-B · 501 C · G1" or the no-fit line. */
  suggestion?: string;
}) {
  const transit = datePart(b.start) === datePart(b.end);
  const nights = Math.max(1, diffDays(datePart(b.start), datePart(b.end)));
  const guests = b.adults + b.children;
  return (
    <div className="ops-row flex items-stretch bg-[#fffdf7]">
      <Link href={`/admin/bookings/${b.id}`} className="grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 px-4 py-3 sm:grid-cols-[9.5rem_minmax(0,1fr)_auto]">
        <span className="order-2 col-span-2 truncate text-sm font-semibold text-[#34382f] sm:order-none sm:col-span-1">
          {roomNames.length ? roomNames.join(", ") : "Room to allot"}
        </span>
        <span className="order-1 min-w-0 sm:order-none">
          <span className="block truncate font-semibold">{b.name}</span>
          <span className="mt-0.5 block truncate text-sm text-[#5f6459]">
            {fmtDate(datePart(b.start), "day")} {fmtTime(timePart(b.start))} → {fmtDate(datePart(b.end), "day")} {fmtTime(timePart(b.end))}
            {" · "}{transit ? "transit, few hours" : `${nights} night${nights === 1 ? "" : "s"}`} · {guests} guest{guests === 1 ? "" : "s"}
            <span className="text-[#7c5a12]"> · {fatemiLabel(datePart(b.start))}</span>
          </span>
          {suggestion && <span className="mt-0.5 block truncate text-sm font-medium text-[#3d5c40]">{suggestion}</span>}
        </span>
        <StatusBadge status={b.status} />
      </Link>
      {reply && b.phone && (
        <a
          href={waLink(b.phone, replyText(b, roomNames, received ?? b.advance))}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Reply to ${b.name} on WhatsApp`}
          className="flex w-12 shrink-0 items-center justify-center border-l border-[#e3dbc8] text-[#3d5c40] hover:bg-[#eef0e6]"
        >
          <MessageCircle size={20} aria-hidden />
        </a>
      )}
    </div>
  );
}
