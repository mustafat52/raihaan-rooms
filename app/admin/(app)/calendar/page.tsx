import type { Metadata } from "next";
import { loadAll } from "@/lib/data";
import { todayIST } from "@/lib/time";
import CalendarView from "@/components/admin/CalendarView";
import { PageTitle } from "@/components/admin/Bits";

export const metadata: Metadata = { title: "Calendar" };

export default async function CalendarPage() {
  const { rooms, bookings, blocks } = await loadAll();
  return (
    <div className="mx-auto max-w-3xl">
      <PageTitle title="Calendar" />
      <CalendarView rooms={rooms} bookings={bookings} blocks={blocks} today={todayIST()} />
    </div>
  );
}
