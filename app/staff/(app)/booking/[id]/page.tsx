import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, MessageCircle, Phone } from "lucide-react";
import { db } from "@/lib/db";
import { getRooms } from "@/lib/data";
import { emptyStay, staffCanSee } from "@/lib/staff-data";
import { waLink } from "@/lib/admin-utils";
import { fmtDT } from "@/lib/time";
import type { Booking, Stay } from "@/lib/types";
import StayEditor from "@/components/staff/StayEditor";

export const metadata: Metadata = { title: "Guest record" };
export const dynamic = "force-dynamic";

export default async function StaffBooking({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const booking = await db.get<Booking>("bookings", id);
  if (!booking || booking.status !== "confirmed" || !staffCanSee(booking)) notFound();
  const [stay, rooms] = await Promise.all([db.get<Stay>("stays", id), getRooms()]);
  const names = Object.fromEntries(rooms.map((r) => [r.id, r.name]));
  const tel = booking.phone.replace(/[^\d+]/g, "");

  // Only what staff need. Prices and payments are not sent to this app.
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

      {tel && (
        <div className="mt-3 grid grid-cols-2 gap-2">
          <a href={`tel:${tel}`} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg border border-[#c9bfa6] bg-white font-semibold hover:bg-[#faf6ea]"><Phone size={18} aria-hidden /> Call</a>
          <a href={waLink(booking.phone, `Salaam ${booking.name}, this is Raihan Rooms.`)} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg border border-[#c9bfa6] bg-white font-semibold hover:bg-[#faf6ea]"><MessageCircle size={18} aria-hidden /> WhatsApp</a>
        </div>
      )}

      <StayEditor
        bookingId={booking.id}
        bookerName={booking.name}
        bookerIts={booking.its}
        expectedGuests={booking.adults + booking.children}
        initial={stay ?? emptyStay(booking.id)}
      />
    </>
  );
}
