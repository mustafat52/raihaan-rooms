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
    <header className="sticky top-0 z-40 bg-ink text-white">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
        <Link href="/" className="flex items-center gap-3" aria-label="Raihan Rooms, home">
          <ArchMark className="h-7 w-5 text-brass" />
          <span className="font-display text-2xl leading-none">Raihan Rooms</span>
        </Link>

        <nav className="hidden items-center gap-7 md:flex" aria-label="Main">
          {LINKS.map((l) => {
            const active = path === l.href || path.startsWith(`${l.href}/`);
            return (
              <Link
                key={l.href}
                href={l.href}
                aria-current={active ? "page" : undefined}
                className={`py-2 text-[15px] underline-offset-[10px] hover:text-brass ${
                  active ? "text-brass underline decoration-brass decoration-2" : "text-white/85"
                }`}
              >
                {l.label}
              </Link>
            );
          })}
          <Link
            href="/book"
            className="rounded-full bg-brass px-5 py-2 text-[15px] font-semibold text-ink transition-colors hover:bg-white"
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
        <nav className="border-t border-white/10 bg-ink px-5 pb-6 pt-2 md:hidden" aria-label="Mobile">
          {LINKS.map((l) => (
            <Link key={l.href} href={l.href} className="block border-b border-white/10 py-4 font-display text-2xl">
              {l.label}
            </Link>
          ))}
          <Link href="/book" className="mt-5 flex min-h-12 items-center justify-center rounded-full bg-brass font-semibold text-ink">
            {selected.length > 0 ? `Your request (${selected.length})` : "Request a room"}
          </Link>
        </nav>
      )}
    </header>
  );
}
