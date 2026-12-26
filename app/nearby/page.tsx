import Photo from "@/components/Photo";
import type { Metadata } from "next";
import Link from "next/link";
import { ExternalLink, MessageCircle } from "lucide-react";
import NearbyExplorer from "@/components/NearbyExplorer";
import PageIntro from "@/components/PageIntro";
import { PLACES } from "@/lib/places";
import { SITE } from "@/lib/config";

export const metadata: Metadata = { title: "Nearby" };

export default function NearbyPage() {
  const mapUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(SITE.addressLines.join(" "))}`;
  const mazaar = PLACES.find((p) => p.name === "Mazaar e Saifee");
  const others = PLACES.filter((p) => p.meters === null && p.name !== "Mazaar e Saifee");
  const count = PLACES.filter((p) => p.meters !== null).length;

  return (
    <main>
      <PageIntro title="A short walk from everything">
        {count} places within a 5-minute walk, measured on foot from our front door. The nearest is 48 metres away.
      </PageIntro>

      <div className="mx-auto max-w-7xl px-5 pt-12 md:px-8">
        <section className="navy-panel grid items-center gap-8 overflow-hidden rounded-[2.5rem] text-white shadow-raised md:grid-cols-[minmax(0,1fr)_0.8fr]">
          <div className="p-7 md:p-12">
            <h2 className="text-4xl md:text-5xl">Mazaar e Saifee</h2>
            <p className="mt-4 max-w-md leading-relaxed text-white/80">
              {mazaar?.note} Every walking time on this page is measured from our front door. Message us and we will
              tell you the easiest way to walk there.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <a
                href={`https://wa.me/${SITE.whatsapp}?text=${encodeURIComponent("Salaam, how do I walk to Mazaar e Saifee from Raihan Rooms?")}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-12 items-center gap-2 rounded-full bg-brass px-6 font-semibold text-ink hover:bg-white"
              >
                <MessageCircle size={18} aria-hidden /> Ask us for directions
              </a>
              <a
                href={mapUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-12 items-center gap-2 rounded-full border border-white/35 px-6 font-medium hover:bg-white/10"
              >
                Open the map <ExternalLink size={16} aria-hidden />
              </a>
            </div>
          </div>
          <div className="px-7 pb-0 md:p-0 md:pr-12 md:pt-10">
            <div className="arch relative aspect-[4/3] w-full overflow-hidden md:aspect-[4/5]">
              <Photo src="/hero.jpg" alt="Mazaar e Saifee and the masjid courtyard" sizes="(min-width: 768px) 800px, 100vw" className="object-cover object-[75%_center]" />
            </div>
          </div>
        </section>
      </div>

      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-14 px-5 py-14 md:px-8 md:grid-cols-[1.6fr_1fr] md:gap-20">
        <NearbyExplorer />

        <aside className="space-y-8 self-start md:sticky md:top-24">
          {others.length > 0 && (
            <div>
              <h2 className="text-3xl">Also close by</h2>
              <ul className="mt-4 divide-y divide-line border-y border-line">
                {others.map((p) => (
                  <li key={p.name} className="py-4">
                    <p className="font-display text-xl">{p.name}</p>
                    <p className="mt-1 text-sm leading-relaxed text-slate">{p.note}</p>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div className="rounded-[2rem] border border-line/80 bg-gradient-to-b from-white to-[#fdfbf6] p-6 shadow-card">
            <h2 className="text-2xl">Our address</h2>
            <address className="mt-3 text-sm not-italic leading-relaxed text-slate">
              {SITE.addressLines.map((l) => (
                <span key={l} className="block">{l}</span>
              ))}
            </address>
            <Link href="/rooms" className="mt-5 inline-flex min-h-11 items-center rounded-full bg-ink px-6 text-sm font-semibold text-white hover:bg-navy-2">
              See the rooms
            </Link>
          </div>
        </aside>
      </div>
    </main>
  );
}
