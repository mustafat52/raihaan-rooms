import type { Metadata } from "next";
import { getBookings, getPayments, getRooms } from "@/lib/data";
import { todayIST } from "@/lib/time";
import PaymentsManager from "@/components/admin/PaymentsManager";
import { PageTitle } from "@/components/admin/Bits";

export const metadata: Metadata = { title: "Payments" };

export default async function PaymentsPage() {
  const [bookings, payments, rooms] = await Promise.all([getBookings(), getPayments(), getRooms()]);
  return (
    <div>
      <PageTitle title="Payments" />
      <p className="-mt-3 mb-5 max-w-2xl text-sm text-[#5f6459]">What each room was given for, how much has been received, and what balance is still to collect.</p>
      <PaymentsManager
        bookings={bookings.filter((b) => b.status === "confirmed")}
        payments={payments}
        roomNames={Object.fromEntries(rooms.map((r) => [r.id, r.name]))}
        today={todayIST()}
      />
    </div>
  );
}
