"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import {
  CalendarDays,
  ChartColumn,
  ClipboardList,
  DoorOpen,
  Ellipsis,
  IndianRupee,
  MessageCircle,
  ReceiptText,
  Shirt,
  Sun,
  Wallet,
  Wifi,
  X,
} from "lucide-react";

type Tab = { href: string; label: string; icon: typeof Sun; exact?: boolean };
const GROUPS: { label: string; tabs: Tab[] }[] = [
  {
    label: "Operations",
    tabs: [
      { href: "/admin", label: "Today", icon: Sun, exact: true },
      { href: "/admin/bookings", label: "Bookings", icon: ClipboardList },
      { href: "/admin/calendar", label: "Calendar", icon: CalendarDays },
      { href: "/admin/wifi", label: "Wi-Fi", icon: Wifi },
      { href: "/admin/laundry", label: "Laundry", icon: Shirt },
    ],
  },
  {
    label: "Money",
    tabs: [
      { href: "/admin/payments", label: "Payments", icon: Wallet },
      { href: "/admin/expenses", label: "Expenses", icon: ReceiptText },
      { href: "/admin/reports", label: "Reports", icon: ChartColumn },
    ],
  },
  {
    label: "Setup",
    tabs: [
      { href: "/admin/rooms", label: "Rooms", icon: DoorOpen },
      { href: "/admin/rates", label: "Prices", icon: IndianRupee },
      { href: "/admin/message-settings", label: "Message settings", icon: MessageCircle },
    ],
  },
];

const ALL = GROUPS.flatMap((g) => g.tabs);
const PRIMARY = [ALL[0], ALL[1], ALL[2]];

export default function AdminNav({ variant }: { variant: "side" | "bottom" }) {
  const path = usePathname();
  const [moreOpen, setMoreOpen] = useState(false);
  const active = (t: Tab) => (t.exact ? path === t.href : path.startsWith(t.href));
  const secondaryActive = ALL.slice(3).some(active);

  useEffect(() => setMoreOpen(false), [path]);
  useEffect(() => {
    if (!moreOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMoreOpen(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [moreOpen]);

  if (variant === "side") {
    return (
      <nav aria-label="Admin" className="space-y-6">
        {GROUPS.map((group) => (
          <div key={group.label}>
            <p className="px-3 text-[11px] font-bold uppercase tracking-[0.12em] text-[#7a7e72]">{group.label}</p>
            <ul className="mt-1.5 space-y-0.5">
              {group.tabs.map((t) => {
                const on = active(t);
                return (
                  <li key={t.href}>
                    <Link
                      href={t.href}
                      aria-current={on ? "page" : undefined}
                      className={`flex min-h-11 items-center gap-2.5 border-l-2 px-3 text-[15px] transition-colors ${
                        on
                          ? "border-[#3d5c40] bg-[#eef0e6] font-semibold text-[#22251f]"
                          : "border-transparent font-medium text-[#454a40] hover:bg-[#faf6ea] hover:text-[#22251f]"
                      }`}
                    >
                      <t.icon size={18} strokeWidth={on ? 2.2 : 1.8} aria-hidden className={on ? "text-[#3d5c40]" : "text-[#7a7e72]"} />
                      {t.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>
    );
  }

  return (
    <>
      {moreOpen && (
        <div className="fixed inset-0 z-40 md:hidden" role="dialog" aria-modal="true" aria-label="More sections">
          <button aria-label="Close menu" className="absolute inset-0 h-full w-full bg-black/35" onClick={() => setMoreOpen(false)} />
          <div className="absolute inset-x-0 bottom-0 max-h-[82svh] overflow-y-auto border-t border-[#b9ae94] bg-[#fffdf7] pb-[max(1rem,env(safe-area-inset-bottom))] pt-2">
            <div className="flex items-center justify-between px-4 pb-2 pt-1">
              <p className="text-base font-semibold">All sections</p>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                aria-label="Close"
                className="grid h-11 w-11 place-items-center rounded-lg text-[#454a40] hover:bg-[#faf6ea]"
              >
                <X size={20} aria-hidden />
              </button>
            </div>
            {GROUPS.map((group) => (
              <div key={group.label} className="border-t border-[#e3dbc8] px-2 py-2">
                <p className="px-2 pb-1 pt-1 text-[11px] font-bold uppercase tracking-[0.12em] text-[#7a7e72]">{group.label}</p>
                <ul>
                  {group.tabs.map((t) => {
                    const on = active(t);
                    return (
                      <li key={t.href}>
                        <Link
                          href={t.href}
                          aria-current={on ? "page" : undefined}
                          className={`flex min-h-12 items-center gap-3 rounded-lg px-3 text-base ${
                            on ? "bg-[#eef0e6] font-semibold text-[#22251f]" : "font-medium text-[#34382f] hover:bg-[#faf6ea]"
                          }`}
                        >
                          <t.icon size={19} aria-hidden className={on ? "text-[#3d5c40]" : "text-[#7a7e72]"} />
                          {t.label}
                          {on && <span className="ml-auto text-xs font-semibold text-[#3d5c40]">Open</span>}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        </div>
      )}
      <nav
        aria-label="Admin"
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-[#b9ae94] bg-[#fffdf7] pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        {PRIMARY.map((t) => {
          const on = active(t);
          return (
            <Link
              key={t.href}
              href={t.href}
              aria-current={on ? "page" : undefined}
              className={`flex min-h-16 flex-col items-center justify-center gap-1 border-t-2 px-1 text-xs ${
                on ? "border-[#3d5c40] font-semibold text-[#22251f]" : "border-transparent font-medium text-[#5f6459]"
              }`}
            >
              <t.icon size={21} strokeWidth={on ? 2.3 : 1.8} aria-hidden className={on ? "text-[#3d5c40]" : ""} />
              {t.label}
            </Link>
          );
        })}
        <button
          type="button"
          onClick={() => setMoreOpen(true)}
          aria-haspopup="dialog"
          aria-expanded={moreOpen}
          className={`flex min-h-16 flex-col items-center justify-center gap-1 border-t-2 px-1 text-xs ${
            secondaryActive ? "border-[#3d5c40] font-semibold text-[#22251f]" : "border-transparent font-medium text-[#5f6459]"
          }`}
        >
          <Ellipsis size={21} strokeWidth={secondaryActive ? 2.3 : 1.8} aria-hidden className={secondaryActive ? "text-[#3d5c40]" : ""} />
          More
        </button>
      </nav>
    </>
  );
}
