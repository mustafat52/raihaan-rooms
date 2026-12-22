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
    <nav aria-label="Staff" className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-3 border-t border-line bg-white pb-[env(safe-area-inset-bottom)]">
      {TABS.map((t) => (
        <Link key={t.href} href={t.href} aria-current={on(t) ? "page" : undefined}
          className={`relative flex min-h-16 flex-col items-center justify-center gap-1 text-xs font-medium ${on(t) ? "text-ink" : "text-slate"}`}>
          {on(t) && <span className="absolute inset-x-8 top-0 h-[3px] rounded-b bg-brass" aria-hidden />}
          <t.icon size={22} aria-hidden strokeWidth={on(t) ? 2.4 : 1.8} />
          {t.label}
        </Link>
      ))}
    </nav>
  );
}
