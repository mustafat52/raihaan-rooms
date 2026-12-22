"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarDays, ChartColumn, ClipboardList, DoorOpen, IndianRupee, Sun } from "lucide-react";

const TABS = [
  { href: "/admin", label: "Today", icon: Sun, exact: true },
  { href: "/admin/bookings", label: "Bookings", icon: ClipboardList },
  { href: "/admin/calendar", label: "Calendar", icon: CalendarDays },
  { href: "/admin/rooms", label: "Rooms", icon: DoorOpen },
  { href: "/admin/rates", label: "Prices", icon: IndianRupee },
  { href: "/admin/reports", label: "Reports", icon: ChartColumn },
];

export default function AdminNav({ variant }: { variant: "side" | "bottom" }) {
  const path = usePathname();
  const active = (t: (typeof TABS)[number]) => (t.exact ? path === t.href : path.startsWith(t.href));

  if (variant === "side") {
    return (
      <nav aria-label="Admin" className="space-y-1">
        {TABS.map((t) => (
          <Link
            key={t.href}
            href={t.href}
            aria-current={active(t) ? "page" : undefined}
            className={`relative flex min-h-11 items-center gap-3 rounded-xl px-3 text-[15px] ${
              active(t) ? "bg-white/10 font-medium text-brass" : "text-white/80 hover:bg-white/5 hover:text-white"
            }`}
          >
            <t.icon size={19} aria-hidden /> {t.label}
          </Link>
        ))}
      </nav>
    );
  }

  return (
    <nav
      aria-label="Admin"
      className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-6 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      {TABS.map((t) => (
        <Link
          key={t.href}
          href={t.href}
          aria-current={active(t) ? "page" : undefined}
          className={`relative flex min-h-16 flex-col items-center justify-center gap-1 text-[11px] font-medium ${
            active(t) ? "text-ink" : "text-slate"
          }`}
        >
          {active(t) && <span className="absolute inset-x-5 top-0 h-[3px] rounded-b bg-brass" aria-hidden />}
          <t.icon size={21} aria-hidden strokeWidth={active(t) ? 2.4 : 1.8} />
          {t.label}
        </Link>
      ))}
    </nav>
  );
}
