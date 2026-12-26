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
    <div className="fixed inset-x-0 bottom-0 z-30 border-t border-brass/25 bg-deep/92 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-xl md:hidden">
      <Link href="/book" className="pressable flex min-h-14 items-center justify-center rounded-full bg-gradient-to-b from-[#e3b45e] to-brass px-6 font-semibold text-deep shadow-raised">
        Send request for {selected.length} room{selected.length === 1 ? "" : "s"}
      </Link>
    </div>
  );
}
