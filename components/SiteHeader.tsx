"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useBooking } from "@/lib/booking-context";
import ArchMark from "./ArchMark";

const LINKS = [
  { href: "/rooms", label: "Rooms" },
  { href: "/nearby", label: "Nearby" },
  { href: "/about", label: "Our story" },
  { href: "/contact", label: "Contact" },
];

export default function SiteHeader() {
  const path = usePathname();
  const { selected } = useBooking();
  const [open, setOpen] = useState(false);

  useEffect(() => setOpen(false), [path]);

  return (
    <header className="sticky top-0 z-40 border-b border-brass/20 bg-deep text-white shadow-[0_18px_40px_-24px_rgb(5_13_24/0.9)] md:bg-deep/92 md:backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-5 md:h-[4.5rem] md:px-8">
        <Link href="/" className="flex items-center gap-3" aria-label="Raihan Rooms, home">
          <span className="arch-sm grid h-10 w-8 place-items-center md:h-11 md:w-9 bg-white/[0.06] ring-1 ring-inset ring-brass/40"><ArchMark className="mt-1 h-7 w-5 text-brass" /></span>
          <span><span className="block font-display text-[1.35rem] leading-none md:text-[1.65rem]">Raihan Rooms</span><span className="mt-1 block text-[9px] font-bold uppercase tracking-[0.2em] md:text-[10px] md:tracking-[0.24em] text-brass/90">Begampura · Surat</span></span>
        </Link>

        <nav className="hidden items-center gap-8 md:flex" aria-label="Main">
          {LINKS.map((l) => {
            const active = path === l.href || path.startsWith(`${l.href}/`);
            return (
              <Link
                key={l.href}
                href={l.href}
                aria-current={active ? "page" : undefined}
                className={`py-2 text-[15px] font-medium tracking-wide underline-offset-[12px] transition-colors hover:text-brass ${
                  active ? "text-brass underline decoration-brass decoration-2" : "text-white/85"
                }`}
              >
                {l.label}
              </Link>
            );
          })}
          <Link
            href="/book"
            className="pressable rounded-full bg-gradient-to-b from-[#e3b45e] to-brass px-6 py-3 text-[15px] font-semibold text-deep shadow-card hover:brightness-110"
          >
            {selected.length > 0 ? `Your request (${selected.length})` : "Request a room"}
          </Link>
        </nav>

        <button
          className="relative grid h-11 w-11 place-items-center md:hidden"
          aria-expanded={open}
          aria-label={open ? "Close menu" : "Open menu"}
          onClick={() => setOpen((o) => !o)}
        >
          <span className="relative block h-3 w-6">
            <span className={`absolute left-0 h-0.5 w-6 bg-current transition-all ${open ? "top-1.5 rotate-45" : "top-0"}`} />
            <span className={`absolute left-0 h-0.5 w-6 bg-current transition-all ${open ? "top-1.5 -rotate-45" : "top-3"}`} />
          </span>
          {selected.length > 0 && !open && <span className="absolute right-1 top-1 h-2.5 w-2.5 rounded-full bg-brass" aria-hidden />}
        </button>
      </div>

      {open && (
        <nav className="border-t border-white/10 bg-deep px-5 pb-7 pt-2 md:hidden" aria-label="Mobile">
          {LINKS.map((l) => (
            <Link key={l.href} href={l.href} className="flex min-h-12 items-center border-b border-white/10 py-3 font-display text-[1.35rem]">
              {l.label}
            </Link>
          ))}
          <Link href="/book" className="mt-5 flex min-h-[52px] items-center justify-center rounded-full bg-gradient-to-b from-[#e3b45e] to-brass font-semibold text-deep">
            {selected.length > 0 ? `Your request (${selected.length})` : "Request a room"}
          </Link>
        </nav>
      )}
    </header>
  );
}
