import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import { getBookings, getRooms } from "@/lib/data";
import { todayIST } from "@/lib/time";
import BookingList, { type FilterKey } from "@/components/admin/BookingList";
import { PageTitle, btnDark } from "@/components/admin/Bits";

export const metadata: Metadata = { title: "Bookings" };
const KEYS: FilterKey[] = ["requests", "upcoming", "inhouse", "past", "cancelled", "all"];

export default async function BookingsPage({ searchParams }: { searchParams: Promise<{ f?: string }> }) {
  const { f } = await searchParams;
  const [bookings, rooms] = await Promise.all([getBookings(), getRooms()]);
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
        roomNames={Object.fromEntries(rooms.map((r) => [r.id, r.name]))}
        today={todayIST()}
        initial={initial}
      />
    </div>
  );
}
