import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, MessageCircle, Phone } from "lucide-react";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { getPayments, getRooms, getWifiRequests } from "@/lib/data";
import { paymentStatusLabel, paymentSummary } from "@/lib/payments";
import { emptyStay, staffCanSee } from "@/lib/staff-data";
import { waLink } from "@/lib/admin-utils";
import { fmtDT, money } from "@/lib/time";
import type { Booking, Stay } from "@/lib/types";
import StayEditor from "@/components/staff/StayEditor";
import WifiRequestPanel from "@/components/staff/WifiRequestPanel";
import { isCurrentBooking } from "@/lib/operations";
import { nowIST } from "@/lib/time";

export const metadata: Metadata = { title: "Guest record" };
export const dynamic = "force-dynamic";

export default async function StaffBooking({ params }: { params: Promise<{ id: string }> }) {
  await requireStaff();
  const { id } = await params;
  const booking = await db.get<Booking>("bookings", id);
  if (!booking || booking.status !== "confirmed" || !staffCanSee(booking)) notFound();
  const [stay, rooms, payments, wifiRequests] = await Promise.all([
    db.get<Stay>("stays", id),
    getRooms(),
    getPayments([{ field: "bookingId", eq: id }]),
    getWifiRequests([{ field: "bookingId", eq: id }]),
  ]);
  const payment = paymentSummary(booking, payments);
  const names = Object.fromEntries(rooms.map((r) => [r.id, r.name]));
  const tel = booking.phone.replace(/[^\d+]/g, "");

  // Read-only for staff: what the room(s) were given for, received and balance.
  // Payment entries themselves (methods, notes, dates) stay admin-only.
  return (
    <>
      <Link href="/staff" className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-[#454a40]"><ArrowLeft size={16} aria-hidden /> Back</Link>
      <h1 className="mt-1 text-[1.65rem] leading-tight">{booking.name}</h1>
      <p className="mt-1 text-lg font-semibold">{booking.rooms.map((r) => names[r.roomId] ?? r.roomId).join(", ")}</p>

      <div className="mt-4 grid gap-x-6 gap-y-3 rounded-lg border border-[#d9d1bf] bg-[#fffdf7] p-4 text-[15px] sm:grid-cols-2">
        <p><span className="block text-xs font-semibold uppercase tracking-[0.07em] text-[#7a7e72]">Expected arrival</span>{fmtDT(booking.start)}</p>
        <p><span className="block text-xs font-semibold uppercase tracking-[0.07em] text-[#7a7e72]">Expected departure</span>{fmtDT(booking.end)}</p>
        <p><span className="block text-xs font-semibold uppercase tracking-[0.07em] text-[#7a7e72]">Guests</span>{booking.adults} adult{booking.adults === 1 ? "" : "s"}{booking.children ? `, ${booking.children} child${booking.children === 1 ? "" : "ren"}` : ""}</p>
        {booking.city && <p><span className="block text-xs font-semibold uppercase tracking-[0.07em] text-[#7a7e72]">From</span>{booking.city}</p>}
        {booking.notes && <p className="sm:col-span-2"><span className="block text-xs font-semibold uppercase tracking-[0.07em] text-[#7a7e72]">Notes</span>{booking.notes}</p>}
      </div>

      <section aria-labelledby="staff-payment" className="mt-4 rounded-lg border border-[#d9d1bf] bg-[#fffdf7] p-4">
        <div className="flex items-baseline justify-between gap-3">
          <h2 id="staff-payment" className="text-lg">Payment</h2>
          <span className={`ops-status ${payment.balance ? "text-[#8f3d31]" : payment.status === "paid" ? "text-[#3d5c40]" : "text-[#7c5a12]"}`}>
            {paymentStatusLabel(payment.status)}
          </span>
        </div>
        {booking.rooms.length > 1 && (
          <ul className="mt-3 divide-y divide-[#e3dbc8] border-y border-[#e3dbc8]">
            {booking.rooms.map((r) => (
              <li key={r.roomId} className="flex items-baseline justify-between gap-3 py-2 text-[15px]">
                <span>{names[r.roomId] ?? r.roomId}</span>
                <span className="font-semibold tabular-nums">{r.amount == null ? "Price not set yet" : money(r.amount)}</span>
              </li>
            ))}
          </ul>
        )}
        <dl className="mt-3 grid grid-cols-3 divide-x divide-[#e3dbc8]">
          <div className="pr-3">
            <dt className="text-[11px] font-bold uppercase tracking-[0.07em] text-[#5f6459]">Given for</dt>
            <dd className="mt-1 text-lg font-semibold leading-tight tabular-nums">{payment.total == null ? "Not set yet" : money(payment.total)}</dd>
          </div>
          <div className="px-3">
            <dt className="text-[11px] font-bold uppercase tracking-[0.07em] text-[#5f6459]">Received</dt>
            <dd className="mt-1 text-lg font-semibold leading-tight tabular-nums text-[#3d5c40]">{money(payment.received)}</dd>
          </div>
          <div className="pl-3 text-right">
            <dt className="text-[11px] font-bold uppercase tracking-[0.07em] text-[#5f6459]">Balance</dt>
            <dd className={`mt-1 text-lg font-semibold leading-tight tabular-nums ${payment.balance ? "text-[#8f3d31]" : ""}`}>
              {payment.balance == null ? "—" : money(payment.balance)}
            </dd>
          </div>
        </dl>
        {payment.total == null && (
          <p className="mt-2 text-sm text-[#5f6459]">Price not set yet for {booking.rooms.length > 1 ? "every room" : "this room"} — balance will show once the owner sets it.</p>
        )}
        <p className="mt-2 text-sm text-[#5f6459]">Payments are recorded by the owner.</p>
      </section>

      {tel && (
        <div className="mt-3 grid grid-cols-2 gap-2">
          <a href={`tel:${tel}`} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg border border-[#c9bfa6] bg-white font-semibold hover:bg-[#faf6ea]"><Phone size={18} aria-hidden /> Call</a>
          <a href={waLink(booking.phone, `Salaam ${booking.name}, this is Raihan Rooms.`)} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg border border-[#c9bfa6] bg-white font-semibold hover:bg-[#faf6ea]"><MessageCircle size={18} aria-hidden /> WhatsApp</a>
        </div>
      )}

      <WifiRequestPanel
        bookingId={booking.id}
        rooms={booking.rooms.map((r) => ({ id: r.roomId, name: names[r.roomId] ?? r.roomId }))}
        initial={wifiRequests}
        current={isCurrentBooking(booking, stay, nowIST().dt)}
      />

      <StayEditor
        bookingId={booking.id}
        bookerName={booking.name}
        bookerPhone={booking.phone}
        bookerIts={booking.its}
        expectedGuests={booking.adults + booking.children}
        initial={stay ?? emptyStay(booking.id)}
      />
    </>
  );
}
