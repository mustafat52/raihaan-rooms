"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BedDouble, CalendarDays, ClipboardList } from "lucide-react";

const TABS = [
  { href: "/staff", label: "Today", icon: ClipboardList, exact: true },
  { href: "/staff/upcoming", label: "Coming up", icon: CalendarDays },
  { href: "/staff/in-house", label: "In house", icon: BedDouble },
];

export default function StaffNav() {
  const path = usePathname();
  const on = (t: (typeof TABS)[number]) => (t.exact ? path === t.href : path.startsWith(t.href));
  return (
    <nav aria-label="Staff" className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-3 border-t border-[#b9ae94] bg-[#fffdf7] pb-[env(safe-area-inset-bottom)]">
      {TABS.map((t) => {
        const isOn = on(t);
        return (
          <Link
            key={t.href}
            href={t.href}
            aria-current={isOn ? "page" : undefined}
            className={`flex min-h-16 flex-col items-center justify-center gap-1 border-t-2 px-1 text-xs ${
              isOn ? "border-[#3d5c40] font-semibold text-[#22251f]" : "border-transparent font-medium text-[#5f6459]"
            }`}
          >
            <t.icon size={21} strokeWidth={isOn ? 2.3 : 1.8} aria-hidden className={isOn ? "text-[#3d5c40]" : ""} />
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}
