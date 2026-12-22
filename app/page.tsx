import Link from "next/link";
import { ArrowRight, BedDouble, CheckCheck, MessageCircle } from "lucide-react";
import AvailabilityBar from "@/components/AvailabilityBar";
import Cover from "@/components/Cover";
import PriceTag from "@/components/PriceTag";
import WalkRuler from "@/components/WalkRuler";
import { getPublicData } from "@/lib/public-data";
import { priceSummary } from "@/lib/public-pricing";
import { todayIST } from "@/lib/time";

export const dynamic = "force-dynamic";

const STEPS = [
  { icon: BedDouble, title: "Pick your rooms", text: "Add one or more rooms and the dates you need." },
  { icon: MessageCircle, title: "Send on WhatsApp", text: "The form opens WhatsApp with everything already written." },
  { icon: CheckCheck, title: "We confirm", text: "We reply with the room and the rate. Nothing is held until we do." },
];

export default async function Home() {
  const { rooms: ROOMS, rules } = await getPublicData();
  const featured = ["g2", "303", "501-b"].map((id) => ROOMS.find((r) => r.id === id)).filter((r): r is NonNullable<typeof r> => !!r);

  return (
    <main className="flush">
      <section className="bg-ink text-white">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-5 pb-24 pt-8 md:grid-cols-[minmax(0,1fr)_auto] md:gap-16 md:pb-28 md:pt-8">
          <div>
            <h1 className="text-[2.75rem] leading-[1.02] md:text-7xl">
              Stay close to Mazaar e Saifee.
            </h1>
            <p className="mt-6 max-w-md text-lg leading-relaxed text-white/80">
              Clean, simple rooms in Begampura, Surat. Najmi Masjid is 78 metres from our door and Al Jamea-tus-Saifiyah
              is five minutes on foot.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/rooms" className="inline-flex min-h-12 items-center rounded-full bg-brass px-7 font-semibold text-ink hover:bg-white">
                See the rooms
              </Link>
              <Link href="/nearby" className="inline-flex min-h-12 items-center rounded-full border border-white/35 px-7 font-medium hover:bg-white/10">
                What is nearby
              </Link>
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-sm md:mx-0 md:ml-auto md:aspect-[4/5] md:h-[min(36rem,calc(100svh-9rem))] md:w-auto md:max-w-none">
            <div className="arch absolute -right-3 top-3 h-full w-full border border-brass/70" aria-hidden />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/hero.jpg"
              alt="The masjid and domed mazaar in Begampura, Surat"
              className="arch relative aspect-[4/5] w-full object-cover object-[38%_center] md:aspect-auto md:h-full"
            />
          </div>
        </div>
      </section>

      <div className="relative z-10 -mt-9 px-5">
        <AvailabilityBar />
      </div>

      <section className="mx-auto max-w-6xl px-5 pt-24">
        <div className="flex items-end justify-between gap-4">
          <h2 className="text-4xl md:text-5xl">Pick a room</h2>
          <Link href="/rooms" className="inline-flex min-h-11 items-center gap-1.5 whitespace-nowrap font-medium underline underline-offset-4">
            All {ROOMS.length} rooms <ArrowRight size={16} aria-hidden />
          </Link>
        </div>
        <div className="-mx-5 mt-10 flex snap-x gap-5 overflow-x-auto px-5 pb-2 sm:mx-0 sm:grid sm:grid-cols-3 sm:gap-x-8 sm:gap-y-12 sm:overflow-visible sm:px-0">
          {featured.map((r, i) => (
            <Link key={r.id} href={`/rooms/${r.id}`} className={`group block w-[62%] shrink-0 snap-start sm:w-auto ${i === 1 ? "sm:mt-12" : ""}`}>
              <Cover room={r} className="aspect-[4/5] w-full transition-transform duration-300 group-hover:-translate-y-1" />
              <p className="mt-4 text-sm text-gold">{r.typeLabel}</p>
              <h3 className="text-2xl underline-offset-4 group-hover:underline">{r.name}</h3>
              <p className="mt-1 text-sm text-slate">
                Sleeps {r.sleeps}, {r.beds.toLowerCase()}
              </p>
              <div className="mt-2">
                <PriceTag summary={priceSummary(r.id, r.rate, rules, todayIST())} />
              </div>
            </Link>
          ))}
        </div>
      </section>

      <section className="mx-auto mt-24 max-w-6xl px-5">
        <div className="grid gap-10 border-y border-line py-12 md:grid-cols-[0.8fr_1.2fr] md:gap-16">
          <h2 className="text-4xl md:text-5xl">Ask on WhatsApp. We confirm.</h2>
          <ol className="relative grid gap-8 sm:grid-cols-3">
            <div className="absolute left-0 right-0 top-6 hidden border-t border-dashed border-ink/30 sm:block" aria-hidden />
            {STEPS.map((s) => (
              <li key={s.title} className="relative">
                <span className="relative grid h-12 w-12 place-items-center rounded-full bg-ink text-brass">
                  <s.icon size={20} aria-hidden />
                </span>
                <h3 className="mt-4 text-xl">{s.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate">{s.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="mt-24 bg-ink text-white">
        <div className="mx-auto grid max-w-6xl gap-12 px-5 py-20 md:grid-cols-[0.8fr_1.2fr] md:gap-20">
          <div>
            <h2 className="text-4xl md:text-5xl">Everything is a short walk</h2>
            <p className="mt-4 max-w-sm leading-relaxed text-white/75">
              Masjids, halls and the Jamea, measured on foot from our front door.
            </p>
            <Link href="/nearby" className="mt-7 inline-flex min-h-12 items-center gap-2 rounded-full bg-brass px-7 font-semibold text-ink hover:bg-white">
              See all places <ArrowRight size={16} aria-hidden />
            </Link>
          </div>
          <WalkRuler limit={6} dark />
        </div>
      </section>
    </main>
  );
}
