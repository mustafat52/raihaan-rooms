import Link from "next/link";
import { MapPin, MessageCircle } from "lucide-react";
import { SITE } from "@/lib/config";
import ArchMark from "./ArchMark";

export default function SiteFooter() {
  const map = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(SITE.addressLines.join(" "))}`;
  return (
    <footer className="relative overflow-hidden bg-deep text-white"><div className="pointer-events-none absolute -right-24 -top-32 hidden h-80 w-80 rounded-full bg-brass/15 blur-3xl md:block" aria-hidden />
      <div className="relative mx-auto max-w-7xl px-5 pb-28 pt-14 md:px-8 md:pb-10 md:pt-20">
        <div className="grid gap-10 md:grid-cols-[1.4fr_1fr_1fr] md:gap-12">
          <div>
            <span className="arch grid h-16 w-12 place-items-center bg-white/[0.06] ring-1 ring-inset ring-brass/40"><ArchMark className="mt-1.5 h-10 w-7 text-brass" /></span><p className="mt-5 font-display text-[2rem] md:mt-6 md:text-4xl">Raihan Rooms</p><p className="eyebrow mt-2 text-brass">Begampura · Surat</p>
            <p className="mt-6 text-sm text-white/60 md:mt-8">Call or WhatsApp</p>
            <a href={`tel:+${SITE.whatsapp}`} className="font-display text-[2rem] leading-tight hover:text-brass md:text-5xl">
              {SITE.phoneDisplay}
            </a>
            <div className="mt-6 flex flex-wrap gap-3">
              <a
                href={`https://wa.me/${SITE.whatsapp}`}
                target="_blank"
                rel="noopener noreferrer"
                className="pressable inline-flex min-h-12 items-center gap-2 rounded-full bg-gradient-to-b from-[#e3b45e] to-brass px-6 text-sm font-semibold text-deep hover:brightness-110"
              >
                <MessageCircle size={16} aria-hidden /> WhatsApp us
              </a>
              <a
                href={map}
                target="_blank"
                rel="noopener noreferrer"
                className="pressable inline-flex min-h-12 items-center gap-2 rounded-full border border-white/30 px-6 text-sm font-medium hover:bg-white/10"
              >
                <MapPin size={16} aria-hidden /> Directions
              </a>
            </div>
          </div>

          <div>
            <p className="eyebrow mb-4 text-brass/90">Pages</p>
            <ul className="-my-1">
              <li><Link href="/rooms" className="flex min-h-11 items-center hover:text-brass md:min-h-0">Rooms</Link></li>
              <li><Link href="/nearby" className="flex min-h-11 items-center hover:text-brass md:min-h-0">Nearby</Link></li>
              <li><Link href="/about" className="flex min-h-11 items-center hover:text-brass md:min-h-0">Our story</Link></li>
              <li><Link href="/contact" className="flex min-h-11 items-center hover:text-brass md:min-h-0">Contact</Link></li>
              <li><Link href="/book" className="flex min-h-11 items-center hover:text-brass md:min-h-0">Request a room</Link></li>
            </ul>
          </div>

          <div>
            <p className="eyebrow mb-4 text-brass/90">Address</p>
            <address className="text-sm not-italic leading-relaxed text-white/80">
              {SITE.addressLines.map((l) => (
                <span key={l} className="block">{l}</span>
              ))}
            </address>
            <a href={`mailto:${SITE.email}`} className="mt-4 block text-sm text-white/80 underline-offset-4 hover:text-brass hover:underline">
              {SITE.email}
            </a>
          </div>
        </div>

        <div className="mt-14 flex flex-wrap items-center justify-between gap-3 border-t border-white/15 pt-6 text-sm text-white/50">
          <p>© {new Date().getFullYear()} Raihan Rooms, Begampura, Surat</p>
          <p className="font-arabic text-2xl text-brass" lang="ar" dir="rtl">خوش آمديد</p>
        </div>
      </div>
    </footer>
  );
}
