import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth";
import { getBlocksEndingFrom, getBookingsEndingFrom, getConfirmationMessageSettings, getRooms, getRoomStatuses, getRules } from "@/lib/data";
import { addDays, todayIST } from "@/lib/time";
import BookingEditor from "@/components/admin/BookingEditor";
import { PageTitle } from "@/components/admin/Bits";

export const metadata: Metadata = { title: "New booking" };

export default async function NewBooking({ searchParams }: { searchParams: Promise<{ date?: string; room?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  const date = /^\d{4}-\d{2}-\d{2}$/.test(sp.date ?? "") ? sp.date : undefined;
  const from = date && date < todayIST() ? date : addDays(todayIST(), -1);
  const [rooms, bookings, blocks, rules, statuses, messageSettings] = await Promise.all([
    getRooms(),
    getBookingsEndingFrom(from),
    getBlocksEndingFrom(from),
    getRules(),
    getRoomStatuses(),
    getConfirmationMessageSettings(),
  ]);
  return (
    <div className="mx-auto max-w-4xl">
      <PageTitle title="New booking" />
      <BookingEditor
        rooms={rooms}
        bookings={bookings}
        blocks={blocks}
        rules={rules}
        prefill={{ date, roomId: rooms.some((r) => r.id === sp.room) ? sp.room : undefined }}
        today={todayIST()}
        roomStatuses={Object.fromEntries([...statuses].map(([rid, st]) => [rid, st.status]))}
        messageSettings={messageSettings}
      />
    </div>
  );
}
