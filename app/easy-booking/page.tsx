import type { Metadata } from "next";
import { Phone } from "lucide-react";
import EasyBookingForm from "@/components/EasyBookingForm";
import { SITE } from "@/lib/config";
import { todayIST } from "@/lib/time";

export const metadata: Metadata = {
  title: "Simple room request",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

/**
 * Elderly-first simple form: no password, no room browsing, no prices.
 * The guest fills plain details; the owner allots a room and calls them.
 */
export default function EasyBookingPage() {
  return (
    <main className="min-h-dvh bg-[#f4f1e6] px-4 py-6 text-[#1d2419] sm:py-10">
      <div className="mx-auto w-full max-w-xl">
        <header className="mb-6 text-center">
          <p className="text-[1.05rem] font-bold uppercase tracking-[0.18em] text-[#7c5a12]">
            {SITE.name} · {SITE.city}
          </p>
          <h1 className="mt-2 text-[2.2rem] font-bold leading-tight">Ask for a room</h1>
          <p className="mx-auto mt-3 max-w-md text-[1.25rem] leading-relaxed text-[#3d4638]">
            Fill this simple form. The owner will choose a suitable room and call you.
          </p>
          <a
            href={`tel:+${SITE.whatsapp}`}
            className="mt-4 inline-flex min-h-[60px] w-full items-center justify-center gap-2 whitespace-nowrap rounded-full border-2 border-[#2f5d33] bg-white px-4 text-[1.1rem] font-bold text-[#2f5d33]"
          >
            <Phone size={22} aria-hidden /> Call the owner: {SITE.phoneDisplay}
          </a>
        </header>
        <EasyBookingForm
          today={todayIST()}
          ownerPhoneDisplay={SITE.phoneDisplay}
          ownerPhoneHref={`tel:+${SITE.whatsapp}`}
        />
      </div>
    </main>
  );
}
