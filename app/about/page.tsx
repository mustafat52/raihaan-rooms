import HeroPhoto from "@/components/HeroPhoto";
import type { Metadata } from "next";
import Link from "next/link";
import PageIntro from "@/components/PageIntro";

export const metadata: Metadata = { title: "Our story" };

const VALUES = [
  { title: "Simple and clean", text: "Every room is kept tidy and uncluttered. No fuss, nothing you do not need." },
  { title: "Close to the neighbourhood", text: "Rooms chosen for where they are, so the places you came for stay within reach." },
  { title: "A host you can reach", text: "Message or call us directly on WhatsApp. You speak to the people who run the rooms." },
];

export default function AboutPage() {
  return (
    <main>
      <PageIntro title="A little more than a room." />

      <div className="mx-auto grid max-w-7xl gap-9 px-5 py-12 md:gap-12 md:px-8 md:py-16 md:grid-cols-[minmax(0,1fr)_1.1fr]">
        <div className="arch relative aspect-[4/5] w-full overflow-hidden shadow-card ring-1 ring-brass/40 md:max-w-md md:shadow-raised">
          <HeroPhoto alt="Domes and minarets in Begampura, Surat" sizes="(min-width: 768px) 560px, 92vw" className="object-cover object-[50%_42%] md:object-[70%_center]" />
        </div>
        <div className="space-y-4 self-center text-base leading-relaxed text-slate md:space-y-5 md:text-lg">
          <p className="font-display text-[1.65rem] leading-snug text-ink md:text-3xl">
            We believe where you stay shapes how you experience a place.
          </p>
          <p>
            Raihan Rooms is run by a Dawoodi Bohra family for Mumineen visiting Surat. Every room is
            kept simple and clean, close to the neighbourhood you came here for.
          </p>
          <p>No unnecessary fuss. Just a place to settle in, and a host you can reach directly.</p>
        </div>
      </div>

      <section className="navy-panel text-white">
        <ul className="mx-auto grid max-w-7xl gap-8 px-5 py-12 md:gap-10 md:px-8 md:py-16 md:grid-cols-3">
          {VALUES.map((v) => (
            <li key={v.title}>
              <h2 className="text-[1.65rem] text-brass md:text-3xl">{v.title}</h2>
              <p className="mt-2 leading-relaxed text-white/80 md:mt-3 md:text-white/75">{v.text}</p>
            </li>
          ))}
        </ul>
      </section>

      <div className="mx-auto max-w-7xl px-5 pt-12 text-center md:pt-16">
        <h2 className="text-[2.2rem] md:text-4xl">Ready when you are</h2>
        <Link href="/rooms" className="pressable mt-6 inline-flex min-h-[52px] w-full max-w-sm items-center justify-center rounded-full bg-ink px-9 font-semibold text-white shadow-raised hover:bg-navy-2 sm:w-auto md:min-h-14">
          Browse rooms
        </Link>
      </div>
    </main>
  );
}
