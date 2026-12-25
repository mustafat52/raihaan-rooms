"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BedDouble, CalendarDays, Sun } from "lucide-react";

const TABS = [
  { href: "/staff", label: "Today", icon: Sun, exact: true },
  { href: "/staff/upcoming", label: "Coming up", icon: CalendarDays },
  { href: "/staff/in-house", label: "In house", icon: BedDouble },
];

export default function StaffNav() {
  const path = usePathname();
  const on = (t: (typeof TABS)[number]) => (t.exact ? path === t.href : path.startsWith(t.href));
  return (
    <nav
      aria-label="Staff"
      className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-3 border-t border-line/60 bg-white/90 shadow-nav backdrop-blur-xl pb-[env(safe-area-inset-bottom)]"
    >
      {TABS.map((t) => {
        const isOn = on(t);
        return (
          <Link
            key={t.href}
            href={t.href}
            aria-current={isOn ? "page" : undefined}
            className={`flex min-h-16 flex-col items-center justify-center gap-1 px-1 pb-1.5 pt-2 text-xs transition-colors duration-150 active:bg-amber-soft/50 ${
              isOn ? "font-semibold text-ink" : "font-medium text-slate"
            }`}
          >
            <span
              className={`grid h-8 w-14 place-items-center rounded-full transition-colors duration-150 ${
                isOn ? "bg-amber-soft text-ink ring-1 ring-inset ring-brass/35" : "text-slate"
              }`}
              aria-hidden
            >
              <t.icon size={22} strokeWidth={isOn ? 2.4 : 1.8} />
            </span>
            <span className="leading-none">{t.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
