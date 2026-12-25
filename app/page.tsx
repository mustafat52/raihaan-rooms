import Link from "next/link";
import { ArrowRight, BedDouble, CheckCheck, Footprints, MessageCircle, School, KeyRound } from "lucide-react";
import { SITE } from "@/lib/config";
import AvailabilityBar from "@/components/AvailabilityBar";
import Cover from "@/components/Cover";
import Photo from "@/components/Photo";
import PriceTag from "@/components/PriceTag";
import WalkRuler from "@/components/WalkRuler";
import { getPublicData } from "@/lib/public-data";
import { priceSummary } from "@/lib/public-pricing";
import { todayIST } from "@/lib/time";

export const revalidate = 60;

const FACTS = (count: number) => [
  { icon: Footprints, title: "78 metres", text: "to Najmi Masjid" },
  { icon: School, title: "5 minutes", text: "on foot to Al Jamea-tus-Saifiyah" },
  { icon: BedDouble, title: `${count} rooms`, text: "singles to apartments with a kitchen" },
  { icon: KeyRound, title: "Family run", text: "confirmed with you directly" },
];

const STEPS = [
  { icon: BedDouble, title: "Pick your rooms", text: "Add one or more rooms and the dates you need." },
  { icon: MessageCircle, title: "Send on WhatsApp", text: "The form opens WhatsApp with everything already written." },
  { icon: CheckCheck, title: "We confirm", text: "We reply with the room and the rate. Nothing is held until we do." },
];

export default async function Home() {
  const { rooms: ROOMS, rules } = await getPublicData();
  const inset = ROOMS.find((r) => r.id === "303")?.images[0] ?? ROOMS[0]?.images[0];
  const mosaic = ROOMS.filter((r) => r.images.length > 1).slice(0, 5).map((r) => ({ id: r.id, name: r.name, src: r.images[1] }));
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
            <div className="arch relative aspect-[4/5] w-full overflow-hidden md:aspect-auto md:h-full">
              <Photo src="/hero.jpg" alt="The masjid and domed mazaar in Begampura, Surat" sizes="(min-width: 768px) 800px, 100vw" quality={78} priority className="object-cover object-[38%_center]" />
            </div>
            {inset && (
              <div className="arch absolute -left-5 bottom-10 w-28 border-4 border-ink shadow-xl md:-left-12 md:w-40" aria-hidden>
                <div className="relative aspect-[3/4] overflow-hidden arch">
                  <Photo src={inset} alt="" sizes="160px" quality={60} className="object-cover" />
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      <div className="relative z-10 -mt-9 px-5">
        <AvailabilityBar />
      </div>

      <section aria-label="At a glance" className="mx-auto max-w-6xl px-5 pt-14">
        <ul className="grid grid-cols-2 gap-x-6 gap-y-7 md:grid-cols-4">
          {FACTS(ROOMS.length).map((f) => (
            <li key={f.title} className="flex items-start gap-3">
              <span className="grid size-11 shrink-0 place-items-center rounded-full bg-ink text-brass">
                <f.icon size={20} aria-hidden />
              </span>
              <span>
                <span className="block font-medium leading-snug">{f.title}</span>
                <span className="block text-sm leading-snug text-slate">{f.text}</span>
              </span>
            </li>
          ))}
        </ul>
      </section>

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

      {mosaic.length >= 4 && (
        <section aria-labelledby="inside-h" className="mx-auto mt-24 max-w-6xl px-5">
          <h2 id="inside-h" className="text-4xl md:text-5xl">A look inside</h2>
          <div className="mt-8 grid grid-cols-2 gap-3 md:h-[34rem] md:grid-cols-4 md:grid-rows-2 md:gap-4">
            {mosaic.map((m, i) => (
              <Link
                key={m.id}
                href={`/rooms/${m.id}`}
                className={`group relative block min-h-44 overflow-hidden bg-ink ${i === 0 ? "col-span-2 row-span-2 min-h-72 rounded-t-[999px] rounded-b-3xl" : "rounded-3xl"} ${i === 4 ? "max-md:col-span-2" : ""}`}
              >
                <Photo src={m.src} alt={`${m.name}`} sizes={i === 0 ? "(min-width: 768px) 560px, 92vw" : "(min-width: 768px) 280px, 46vw"} className="object-cover object-[50%_70%] transition-transform duration-700 group-hover:scale-105" />
                <span className="absolute inset-0 bg-gradient-to-t from-deep/70 via-transparent to-transparent" aria-hidden />
                <span className="absolute inset-x-0 bottom-0 p-4 font-display text-xl text-white md:text-2xl">{m.name}</span>
              </Link>
            ))}
          </div>
        </section>
      )}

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

      <section className="mx-auto max-w-6xl px-5 py-24 text-center">
        <h2 className="mx-auto max-w-2xl text-4xl md:text-6xl">Planning a visit to Surat?</h2>
        <p className="mx-auto mt-4 max-w-md text-lg text-slate">Tell us your dates and we will reply on WhatsApp with the room and the rate.</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link href="/book" className="inline-flex min-h-12 items-center rounded-full bg-ink px-8 font-semibold text-white hover:bg-navy-2">
            Request a room
          </Link>
          <a
            href={`https://wa.me/${SITE.whatsapp}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-12 items-center gap-2 rounded-full border border-ink/30 px-8 font-medium hover:bg-sand"
          >
            <MessageCircle size={18} aria-hidden /> Message us
          </a>
        </div>
      </section>
    </main>
  );
}
