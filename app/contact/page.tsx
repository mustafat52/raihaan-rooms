import type { Metadata } from "next";
import { Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import PageIntro from "@/components/PageIntro";
import { SITE } from "@/lib/config";

export const metadata: Metadata = { title: "Contact" };

export default function ContactPage() {
  const card = "hover-lift flex flex-col rounded-[1.5rem] border border-line/80 bg-[#fffdf7] p-6 shadow-card transition-colors md:rounded-[2rem] md:bg-gradient-to-b md:from-white md:to-[#fdfbf6] md:p-7";
  const icon = "arch-sm mb-4 grid h-12 w-11 place-items-center bg-ink text-brass ring-1 ring-inset ring-brass/35 md:mb-6 md:h-14 md:w-12 md:shadow-card";
  const mapUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(SITE.addressLines.join(" "))}`;

  return (
    <main>
      <PageIntro title="Reach us directly">
        For reservations or any question, message us on WhatsApp or call. We reply as soon as we can.
      </PageIntro>

      <div className="mx-auto grid max-w-7xl gap-4 px-5 py-10 md:gap-5 md:px-8 md:py-14 sm:grid-cols-2 lg:grid-cols-4">
        <a href={`https://wa.me/${SITE.whatsapp}`} target="_blank" rel="noopener noreferrer" className={`${card} hover:bg-sand-2`}>
          <span className={icon}><MessageCircle size={22} aria-hidden /></span>
          <p className="text-sm text-slate">WhatsApp</p>
          <p className="mt-1 font-display text-[1.65rem] md:text-3xl">Message us</p>
          <p className="mt-2 text-[15px] leading-relaxed text-slate md:mt-3 md:text-sm">The quickest way to get a reply.</p>
        </a>
        <a href={`tel:+${SITE.whatsapp}`} className={`${card} hover:bg-sand-2`}>
          <span className={icon}><Phone size={22} aria-hidden /></span>
          <p className="text-sm text-slate">Call us</p>
          <p className="mt-1 font-display text-[1.65rem] md:text-3xl">{SITE.phoneDisplay}</p>
          <p className="mt-2 text-[15px] leading-relaxed text-slate md:mt-3 md:text-sm">For reservations or general enquiries.</p>
        </a>
        <a href={`mailto:${SITE.email}`} className={`${card} hover:bg-sand-2`}>
          <span className={icon}><Mail size={22} aria-hidden /></span>
          <p className="text-sm text-slate">Email</p>
          <p className="mt-1 break-all font-display text-xl md:text-2xl">{SITE.email}</p>
          <p className="mt-2 text-[15px] leading-relaxed text-slate md:mt-3 md:text-sm">Send a message and we will get back to you.</p>
        </a>
        <a href={mapUrl} target="_blank" rel="noopener noreferrer" className={`${card} hover:bg-sand-2`}>
          <span className={icon}><MapPin size={22} aria-hidden /></span>
          <p className="text-sm text-slate">Find us</p>
          <address className="mt-1 text-sm not-italic leading-relaxed">
            {SITE.addressLines.map((l) => (
              <span key={l} className="block">{l}</span>
            ))}
          </address>
          <p className="mt-3 text-sm underline underline-offset-4">Open in Google Maps</p>
        </a>
      </div>
    </main>
  );
}
