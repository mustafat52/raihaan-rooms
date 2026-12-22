"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useBooking } from "@/lib/booking-context";

// Mobile only: keeps the request one tap away once a room is selected.
export default function RequestBar() {
  const { selected } = useBooking();
  const path = usePathname();
  if (selected.length === 0 || path === "/book") return null;
  return (
    <div className="fixed inset-x-0 bottom-0 z-30 bg-deep p-3 md:hidden">
      <Link href="/book" className="flex min-h-12 items-center justify-center rounded-full bg-brass px-6 font-semibold text-ink">
        Send request for {selected.length} room{selected.length === 1 ? "" : "s"}
      </Link>
    </div>
  );
}
