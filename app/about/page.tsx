import Photo from "@/components/Photo";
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

      <div className="mx-auto grid max-w-7xl gap-12 px-5 py-16 md:px-8 md:grid-cols-[minmax(0,1fr)_1.1fr]">
        <div className="arch relative aspect-[4/5] w-full max-w-md overflow-hidden shadow-raised ring-1 ring-brass/40">
          <Photo src="/hero.jpg" alt="Domes and minarets in Begampura, Surat" sizes="(min-width: 768px) 800px, 100vw" className="object-cover object-[70%_center]" />
        </div>
        <div className="space-y-5 self-center text-lg leading-relaxed text-slate">
          <p className="font-display text-3xl leading-snug text-ink">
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
        <ul className="mx-auto grid max-w-7xl gap-10 px-5 py-16 md:px-8 md:grid-cols-3">
          {VALUES.map((v) => (
            <li key={v.title}>
              <h2 className="text-3xl text-brass">{v.title}</h2>
              <p className="mt-3 leading-relaxed text-white/75">{v.text}</p>
            </li>
          ))}
        </ul>
      </section>

      <div className="mx-auto max-w-7xl px-5 pt-16 text-center">
        <h2 className="text-4xl">Ready when you are</h2>
        <Link href="/rooms" className="pressable mt-6 inline-flex min-h-14 items-center rounded-full bg-ink px-9 font-semibold text-white shadow-raised hover:bg-navy-2">
          Browse rooms
        </Link>
      </div>
    </main>
  );
}
