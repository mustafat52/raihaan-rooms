import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { getBlocksEndingFrom, getBookingsEndingFrom, getConfirmationMessageSettings, getPayments, getRooms, getRoomStatuses, getRules } from "@/lib/data";
import type { Booking, Stay } from "@/lib/types";
import { emptyStay } from "@/lib/staff-data";
import StayRecord from "@/components/admin/StayRecord";
import { addDays, datePart, todayIST } from "@/lib/time";
import BookingEditor from "@/components/admin/BookingEditor";
import { PageTitle } from "@/components/admin/Bits";

export const metadata: Metadata = { title: "Edit booking" };

export default async function EditBooking({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const booking = await db.get<Booking>("bookings", id);
  if (!booking) notFound();
  const from = datePart(booking.start) < todayIST() ? datePart(booking.start) : addDays(todayIST(), -1);
  const [rooms, bookings, blocks, rules, payments, statuses, messageSettings] = await Promise.all([
    getRooms(),
    getBookingsEndingFrom(from),
    getBlocksEndingFrom(from),
    getRules(),
    getPayments([{ field: "bookingId", eq: id }]),
    getRoomStatuses(),
    getConfirmationMessageSettings(),
  ]);
  const stay = await db.get<Stay>("stays", id);
  return (
    <div className="mx-auto max-w-4xl">
      <PageTitle title={booking.name} />
      <BookingEditor key={booking.updatedAt} rooms={rooms} bookings={bookings} blocks={blocks} rules={rules} booking={booking} payments={payments} today={todayIST()} roomStatuses={Object.fromEntries([...statuses].map(([rid, st]) => [rid, st.status]))} messageSettings={messageSettings} arrivedState={stay?.departedAt ? "departed" : stay?.arrivedAt ? "arrived" : "none"} />
      {booking.status === "confirmed" && <StayRecord booking={booking} stay={stay ?? emptyStay(booking.id)} />}
    </div>
  );
}
