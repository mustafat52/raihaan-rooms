import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth";
import { getCalendarEvents, loadAll } from "@/lib/data";
import { todayIST } from "@/lib/time";
import CalendarView from "@/components/admin/CalendarView";
import { PageTitle } from "@/components/admin/Bits";

export const metadata: Metadata = { title: "Calendar" };

export default async function CalendarPage() {
  // Authenticate before loading bookings/custom events: layout and page can
  // render in parallel, and private data must never enter an unauthenticated
  // RSC payload.
  await requireAdmin();
  const [{ rooms, bookings, blocks }, events] = await Promise.all([loadAll(), getCalendarEvents()]);
  return (
    <div className="mx-auto max-w-4xl">
      <PageTitle title="Calendar" />
      <CalendarView rooms={rooms} bookings={bookings} blocks={blocks} events={events} today={todayIST()} />
    </div>
  );
}
