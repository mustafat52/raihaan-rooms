"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarDays, ChartColumn, ClipboardList, DoorOpen, IndianRupee, ReceiptText, Sun, Wallet } from "lucide-react";

const TABS = [
  { href: "/admin", label: "Today", icon: Sun, exact: true },
  { href: "/admin/bookings", label: "Bookings", icon: ClipboardList },
  { href: "/admin/calendar", label: "Calendar", icon: CalendarDays },
  { href: "/admin/rooms", label: "Rooms", icon: DoorOpen },
  { href: "/admin/rates", label: "Prices", icon: IndianRupee },
  { href: "/admin/payments", label: "Payments", icon: Wallet },
  { href: "/admin/expenses", label: "Expenses", icon: ReceiptText },
  { href: "/admin/reports", label: "Reports", icon: ChartColumn },
];

export default function AdminNav({ variant }: { variant: "side" | "bottom" }) {
  const path = usePathname();
  const active = (t: (typeof TABS)[number]) => (t.exact ? path === t.href : path.startsWith(t.href));

  if (variant === "side") {
    return (
      <nav aria-label="Admin" className="space-y-1.5">
        {TABS.map((t) => {
          const on = active(t);
          return (
            <Link
              key={t.href}
              href={t.href}
              aria-current={on ? "page" : undefined}
              className={`pressable group relative flex min-h-12 items-center gap-3 rounded-2xl py-1.5 pl-4 pr-3 text-[15px] focus-visible:outline-brass ${
                on
                  ? "bg-white/10 font-semibold text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.1)] ring-1 ring-inset ring-white/10"
                  : "font-medium text-white/75 hover:bg-white/[0.06] hover:text-white"
              }`}
            >
              {on && (
                <span
                  className="absolute left-[5px] top-1/2 h-6 w-[3px] -translate-y-1/2 rounded-full bg-gradient-to-b from-brass to-gold"
                  aria-hidden
                />
              )}
              <span
                className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl transition-colors duration-150 ${
                  on
                    ? "bg-brass/15 text-brass ring-1 ring-inset ring-brass/35"
                    : "text-white/65 group-hover:bg-white/[0.07] group-hover:text-white"
                }`}
                aria-hidden
              >
                <t.icon size={19} strokeWidth={on ? 2.3 : 1.9} />
              </span>
              {t.label}
            </Link>
          );
        })}
      </nav>
    );
  }

  return (
    <nav
      aria-label="Admin"
      className="fixed inset-x-0 bottom-0 z-30 flex overflow-x-auto border-t border-line/60 bg-white/90 shadow-nav backdrop-blur-xl pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      {TABS.map((t) => {
        const on = active(t);
        return (
          <Link
            key={t.href}
            href={t.href}
            aria-current={on ? "page" : undefined}
            className={`flex min-h-16 min-w-[4.6rem] flex-1 flex-col items-center justify-center gap-1 px-0.5 pb-1.5 pt-2 text-[11px] transition-colors duration-150 active:bg-amber-soft/50 ${
              on ? "font-semibold text-ink" : "font-medium text-slate"
            }`}
          >
            <span
              className={`grid h-8 w-12 place-items-center rounded-full transition-colors duration-150 ${
                on ? "bg-amber-soft text-ink ring-1 ring-inset ring-brass/35" : "text-slate"
              }`}
              aria-hidden
            >
              <t.icon size={21} strokeWidth={on ? 2.4 : 1.8} />
            </span>
            <span className="leading-none">{t.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
