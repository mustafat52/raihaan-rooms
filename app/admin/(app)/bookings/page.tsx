import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { getBlocks, getBookings, getConfirmationMessageSettings, getPayments, getRoomStatuses, getRooms } from "@/lib/data";
import { todayIST } from "@/lib/time";
import BookingList, { type FilterKey } from "@/components/admin/BookingList";
import { PageTitle, btnDark } from "@/components/admin/Bits";

export const metadata: Metadata = { title: "Bookings" };
const KEYS: FilterKey[] = ["requests", "upcoming", "inhouse", "past", "cancelled", "all"];

export default async function BookingsPage({ searchParams }: { searchParams: Promise<{ f?: string; confirmed?: string }> }) {
  await requireAdmin();
  const { f, confirmed } = await searchParams;
  const [bookings, rooms, payments, blocks, statuses, messageSettings] = await Promise.all([getBookings(), getRooms(), getPayments(), getBlocks(), getRoomStatuses(), getConfirmationMessageSettings()]);
  const initial = KEYS.includes(f as FilterKey) ? (f as FilterKey) : "upcoming";
  return (
    <div>
      <PageTitle title="Bookings">
        <Link href="/admin/bookings/new" className={btnDark}>
          <Plus size={18} aria-hidden /> New
        </Link>
      </PageTitle>
      <BookingList
        bookings={bookings}
        payments={payments}
        roomNames={Object.fromEntries(rooms.map((r) => [r.id, r.name]))}
        today={todayIST()}
        initial={initial}
        rooms={rooms}
        blocks={blocks}
        roomStatuses={Object.fromEntries([...statuses].map(([id, st]) => [id, st.status]))}
        messageSettings={messageSettings}
        justConfirmedId={confirmed}
      />
    </div>
  );
}
