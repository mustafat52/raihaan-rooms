import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { getBlocksEndingFrom, getBookingsEndingFrom, getPayments, getRooms, getRules } from "@/lib/data";
import type { Booking, Stay } from "@/lib/types";
import StayRecord from "@/components/admin/StayRecord";
import { addDays, datePart, todayIST } from "@/lib/time";
import BookingEditor from "@/components/admin/BookingEditor";
import { PageTitle } from "@/components/admin/Bits";

export const metadata: Metadata = { title: "Edit booking" };

export default async function EditBooking({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const booking = await db.get<Booking>("bookings", id);
  if (!booking) notFound();
  const from = datePart(booking.start) < todayIST() ? datePart(booking.start) : addDays(todayIST(), -1);
  const [rooms, bookings, blocks, rules, payments] = await Promise.all([
    getRooms(),
    getBookingsEndingFrom(from),
    getBlocksEndingFrom(from),
    getRules(),
    getPayments([{ field: "bookingId", eq: id }]),
  ]);
  const stay = booking.status === "confirmed" ? await db.get<Stay>("stays", id) : null;
  return (
    <div className="mx-auto max-w-3xl">
      <PageTitle title={booking.name} />
      <BookingEditor key={booking.updatedAt} rooms={rooms} bookings={bookings} blocks={blocks} rules={rules} booking={booking} payments={payments} today={todayIST()} />
      {booking.status === "confirmed" && <StayRecord stay={stay} />}
    </div>
  );
}
