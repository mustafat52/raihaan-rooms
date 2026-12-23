import type { Metadata } from "next";
import { loadAll } from "@/lib/data";
import { todayIST } from "@/lib/time";
import BookingEditor from "@/components/admin/BookingEditor";
import { PageTitle } from "@/components/admin/Bits";

export const metadata: Metadata = { title: "New booking" };

export default async function NewBooking({ searchParams }: { searchParams: Promise<{ date?: string; room?: string }> }) {
  const sp = await searchParams;
  const { rooms, bookings, blocks, rules, dayPct } = await loadAll();
  const date = /^\d{4}-\d{2}-\d{2}$/.test(sp.date ?? "") ? sp.date : undefined;
  return (
    <div className="mx-auto max-w-3xl">
      <PageTitle title="New booking" />
      <BookingEditor
        rooms={rooms}
        bookings={bookings}
        blocks={blocks}
        rules={rules} dayPct={dayPct}
        prefill={{ date, roomId: rooms.some((r) => r.id === sp.room) ? sp.room : undefined }}
        today={todayIST()}
      />
    </div>
  );
}
