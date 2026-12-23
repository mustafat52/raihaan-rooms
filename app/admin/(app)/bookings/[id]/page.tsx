import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { loadAll } from "@/lib/data";
import type { Stay } from "@/lib/types";
import StayRecord from "@/components/admin/StayRecord";
import { todayIST } from "@/lib/time";
import BookingEditor from "@/components/admin/BookingEditor";
import { PageTitle } from "@/components/admin/Bits";

export const metadata: Metadata = { title: "Edit booking" };

export default async function EditBooking({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { rooms, bookings, blocks, rules, dayPct } = await loadAll();
  const booking = bookings.find((b) => b.id === id);
  if (!booking) notFound();
  const stay = booking.status === "confirmed" ? await db.get<Stay>("stays", id) : null;
  return (
    <div className="mx-auto max-w-3xl">
      <PageTitle title={booking.name} />
      <BookingEditor key={booking.updatedAt} rooms={rooms} bookings={bookings} blocks={blocks} rules={rules} dayPct={dayPct} booking={booking} today={todayIST()} />
      {booking.status === "confirmed" && <StayRecord stay={stay} />}
    </div>
  );
}
