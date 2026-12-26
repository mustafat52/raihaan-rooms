import Link from "next/link";
import { ArrowRight, BedDouble, CheckCheck, Clock3, Footprints, KeyRound, MapPin, MessageCircle, School } from "lucide-react";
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

  const facts = [
    { icon: Footprints, title: "78 metres", text: "to Najmi Masjid" },
    { icon: School, title: "5 minutes", text: "on foot to Al Jamea-tus-Saifiyah" },
    { icon: BedDouble, title: `${ROOMS.length} rooms`, text: "singles to apartments with a kitchen" },
    { icon: KeyRound, title: "Family run", text: "confirmed with you directly" },
  ];

  return (
    <main className="flush">
      {/* Cinematic hero: full-bleed photography under a midnight veil. */}
      <section className="relative isolate overflow-hidden bg-deep text-white">
        <div className="absolute inset-0" aria-hidden>
          <div className="hero-drift absolute inset-0">
            <Photo src="/hero.jpg" alt="" sizes="100vw" quality={80} priority className="object-cover object-[38%_center]" />
          </div>
          <div className="absolute inset-0 bg-gradient-to-r from-deep/95 via-deep/70 to-deep/25" />
          <div className="absolute inset-0 bg-gradient-to-t from-deep via-transparent to-deep/40" />
          <div className="absolute -left-32 top-1/3 h-96 w-96 rounded-full bg-brass/20 blur-3xl" />
        </div>

        <div className="relative mx-auto grid min-h-[calc(100svh-4.5rem)] max-w-7xl items-center gap-12 px-5 pb-40 pt-16 md:grid-cols-[minmax(0,1.15fr)_auto] md:px-8 md:pb-44 lg:gap-20">
          <div className="max-w-2xl">
            <p className="rise-in flex items-center gap-3 text-brass">
              <span className="gold-rule w-12" aria-hidden />
              <span className="eyebrow">Begampura · Surat</span>
            </p>
            <h1 className="rise-in rise-in-1 mt-6 text-[3.4rem] leading-[0.98] sm:text-7xl lg:text-[6.2rem]">
              Stay close to
              <span className="block italic text-brass">Mazaar e Saifee.</span>
            </h1>
            <p className="rise-in rise-in-2 mt-7 max-w-xl text-lg leading-relaxed text-white/82 md:text-xl">
              A family-run house of quiet rooms in Begampura — Najmi Masjid is 78 metres from our
              door, and Al Jamea-tus-Saifiyah is five minutes on foot.
            </p>
            <div className="rise-in rise-in-3 mt-9 flex flex-wrap items-center gap-3">
              <Link href="/rooms" className="pressable inline-flex min-h-14 items-center gap-2 rounded-full bg-gradient-to-b from-[#e3b45e] to-brass px-8 font-semibold text-deep shadow-raised hover:brightness-110">
                See the rooms <ArrowRight size={18} aria-hidden />
              </Link>
              <Link href="/nearby" className="pressable glass-dark inline-flex min-h-14 items-center gap-2 rounded-full border border-white/25 px-8 font-medium text-white hover:bg-white/15">
                <MapPin size={18} className="text-brass" aria-hidden /> What is nearby
              </Link>
            </div>
            <p className="rise-in rise-in-3 mt-7 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-white/70">
              <span className="inline-flex items-center gap-1.5"><Clock3 size={15} className="text-brass" aria-hidden /> Check in &amp; out at any time · 2-hour housekeeping gap between guests</span>
              <span className="inline-flex items-center gap-1.5"><MessageCircle size={15} className="text-brass" aria-hidden /> Confirmed personally on WhatsApp</span>
            </p>
          </div>

          <div className="relative mx-auto hidden w-full max-w-sm md:mx-0 md:block md:aspect-[4/5] md:h-[min(34rem,calc(100svh-15rem))] md:w-auto md:max-w-none">
            <div className="arch absolute -right-4 top-4 h-full w-full border border-brass/70" aria-hidden />
            <div className="arch relative aspect-[4/5] w-full overflow-hidden shadow-raised ring-1 ring-white/20 md:aspect-auto md:h-full">
              <Photo src="/hero.jpg" alt="The masjid and domed mazaar in Begampura, Surat" sizes="(min-width: 768px) 560px, 100vw" quality={80} priority className="object-cover object-[38%_center]" />
              <div className="absolute inset-0 bg-gradient-to-t from-deep/45 via-transparent to-transparent" aria-hidden />
            </div>
            {inset && (
              <div className="arch absolute -left-12 bottom-10 w-40 border-4 border-deep shadow-raised" aria-hidden>
                <div className="arch relative aspect-[3/4] overflow-hidden">
                  <Photo src={inset} alt="" sizes="160px" quality={60} className="object-cover" />
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Glass booking bar floating over the hero's foot. */}
      <div className="relative z-20 mx-auto -mt-28 max-w-6xl px-5 md:-mt-32 md:px-8">
        <AvailabilityBar />
      </div>

      <section aria-label="At a glance" className="mx-auto max-w-7xl px-5 pt-16 md:px-8">
        <ul className="grid grid-cols-2 gap-px overflow-hidden rounded-[2rem] border border-line/80 bg-line/70 shadow-card lg:grid-cols-4">
          {facts.map((f) => (
            <li key={f.title} className="flex items-start gap-4 bg-gradient-to-b from-white to-[#fdfbf6] p-5 md:p-6">
              <span className="arch-sm grid size-12 shrink-0 place-items-center bg-ink text-brass shadow-card ring-1 ring-inset ring-brass/35">
                <f.icon size={21} aria-hidden />
              </span>
              <span>
                <span className="block font-display text-2xl leading-none">{f.title}</span>
                <span className="mt-1.5 block text-sm leading-snug text-slate">{f.text}</span>
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="mx-auto max-w-7xl px-5 pt-24 md:px-8 md:pt-32">
        <div className="flex flex-wrap items-end justify-between gap-5">
          <div>
            <p className="flex items-center gap-3 text-gold"><span className="gold-rule w-10" aria-hidden /><span className="eyebrow">Rooms & apartments</span></p>
            <h2 className="mt-4 text-5xl md:text-6xl">Pick a room</h2>
          </div>
          <Link href="/rooms" className="pressable inline-flex min-h-12 items-center gap-2 rounded-full border border-ink/20 bg-white/70 px-6 font-medium shadow-card hover:border-gold/50 hover:bg-white">
            All {ROOMS.length} rooms <ArrowRight size={16} aria-hidden />
          </Link>
        </div>
        <div className="-mx-5 mt-12 flex snap-x gap-6 overflow-x-auto px-5 pb-3 sm:mx-0 sm:grid sm:grid-cols-3 sm:gap-x-8 sm:gap-y-14 sm:overflow-visible sm:px-0">
          {featured.map((r, i) => (
            <Link key={r.id} href={`/rooms/${r.id}`} className={`group block w-[72%] shrink-0 snap-start sm:w-auto ${i === 1 ? "sm:mt-14" : ""}`}>
              <div className="relative">
                <Cover room={r} className="aspect-[4/5] w-full shadow-raised transition-transform duration-500 group-hover:-translate-y-1.5" />
                <span className="glass-dark absolute bottom-4 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border border-white/20 px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-white">
                  {r.typeLabel}
                </span>
              </div>
              <h3 className="mt-6 text-3xl underline-offset-4 group-hover:underline">{r.name}</h3>
              <p className="mt-1.5 text-sm text-slate">Sleeps {r.sleeps} · {r.beds.toLowerCase()} · {r.floor.toLowerCase()}</p>
              <div className="mt-3 border-t border-line pt-3">
                <PriceTag summary={priceSummary(r.id, r.rate, rules, todayIST())} />
              </div>
            </Link>
          ))}
        </div>
      </section>

      <section className="mx-auto mt-24 max-w-7xl px-5 md:mt-32 md:px-8">
        <div className="navy-panel relative overflow-hidden rounded-[2.5rem] px-6 py-12 shadow-raised md:px-12 md:py-16">
          <div className="pointer-events-none absolute -right-20 -top-28 h-72 w-72 rounded-full bg-brass/20 blur-3xl" aria-hidden />
          <div className="relative grid gap-12 md:grid-cols-[0.85fr_1.15fr] md:gap-16">
            <div>
              <p className="flex items-center gap-3 text-brass"><span className="gold-rule w-10" aria-hidden /><span className="eyebrow">How booking works</span></p>
              <h2 className="mt-4 text-5xl md:text-6xl">Ask on WhatsApp. We confirm.</h2>
              <p className="mt-5 max-w-sm leading-relaxed text-white/75">No accounts, no payment gateways — just a message to the family who runs the rooms.</p>
            </div>
            <ol className="grid gap-8 sm:grid-cols-3">
              {STEPS.map((s, i) => (
                <li key={s.title} className="border-t border-white/15 pt-6">
                  <span className="arch-sm grid h-14 w-12 place-items-center bg-white/[0.07] text-brass ring-1 ring-inset ring-brass/35">
                    <s.icon size={22} aria-hidden />
                  </span>
                  <p className="mt-5 text-xs font-bold uppercase tracking-[0.2em] text-brass">Step {i + 1}</p>
                  <h3 className="mt-2 text-2xl">{s.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-white/72">{s.text}</p>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      {mosaic.length >= 4 && (
        <section aria-labelledby="inside-h" className="mx-auto mt-24 max-w-7xl px-5 md:mt-32 md:px-8">
          <p className="flex items-center gap-3 text-gold"><span className="gold-rule w-10" aria-hidden /><span className="eyebrow">Inside the house</span></p>
          <h2 id="inside-h" className="mt-4 text-5xl md:text-6xl">A look inside</h2>
          <div className="mt-10 grid grid-cols-2 gap-3 md:h-[36rem] md:grid-cols-4 md:grid-rows-2 md:gap-4">
            {mosaic.map((m, i) => (
              <Link
                key={m.id}
                href={`/rooms/${m.id}`}
                className={`group relative block min-h-48 overflow-hidden bg-ink shadow-card ${i === 0 ? "col-span-2 row-span-2 min-h-80 rounded-b-[2rem] rounded-t-[999px]" : "rounded-[1.75rem]"} ${i === 4 ? "max-md:col-span-2" : ""}`}
              >
                <Photo src={m.src} alt={m.name} sizes={i === 0 ? "(min-width: 768px) 620px, 92vw" : "(min-width: 768px) 310px, 46vw"} className="object-cover object-[50%_70%] transition-transform duration-700 group-hover:scale-105" />
                <span className="absolute inset-0 bg-gradient-to-t from-deep/75 via-transparent to-transparent" aria-hidden />
                <span className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-3 p-5 font-display text-2xl text-white">
                  {m.name}
                  <ArrowRight size={18} className="shrink-0 text-brass transition-transform duration-300 group-hover:translate-x-1" aria-hidden />
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="relative mt-24 overflow-hidden bg-deep text-white md:mt-32">
        <div className="absolute inset-0 opacity-25" aria-hidden>
          <Photo src="/hero.jpg" alt="" sizes="100vw" quality={60} className="object-cover object-[70%_center]" />
          <div className="absolute inset-0 bg-gradient-to-r from-deep via-deep/85 to-deep/40" />
        </div>
        <div className="relative mx-auto grid max-w-7xl gap-12 px-5 py-20 md:grid-cols-[0.8fr_1.2fr] md:gap-20 md:px-8 md:py-28">
          <div>
            <p className="flex items-center gap-3 text-brass"><span className="gold-rule w-10" aria-hidden /><span className="eyebrow">The neighbourhood</span></p>
            <h2 className="mt-4 text-5xl md:text-6xl">Everything is a short walk</h2>
            <p className="mt-5 max-w-sm leading-relaxed text-white/78">Masjids, halls and the Jamea, measured on foot from our front door.</p>
            <Link href="/nearby" className="pressable mt-8 inline-flex min-h-13 items-center gap-2 rounded-full bg-gradient-to-b from-[#e3b45e] to-brass px-7 py-3.5 font-semibold text-deep shadow-raised hover:brightness-110">
              See all places <ArrowRight size={16} aria-hidden />
            </Link>
          </div>
          <div className="glass-dark rounded-[2rem] border border-white/15 p-6 md:p-8">
            <WalkRuler limit={6} dark />
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-5 py-24 text-center md:px-8 md:py-32">
        <p className="font-arabic text-4xl text-gold" lang="ar" dir="rtl">خوش آمديد</p>
        <h2 className="mx-auto mt-5 max-w-3xl text-5xl md:text-7xl">Planning a visit to Surat?</h2>
        <p className="mx-auto mt-5 max-w-md text-lg leading-relaxed text-slate">Tell us your dates and we will reply on WhatsApp with the room and the rate.</p>
        <div className="mt-9 flex flex-wrap justify-center gap-3">
          <Link href="/book" className="pressable inline-flex min-h-14 items-center gap-2 rounded-full bg-ink px-9 font-semibold text-white shadow-raised hover:bg-navy-2">
            Request a room <ArrowRight size={17} className="text-brass" aria-hidden />
          </Link>
          <a href={`https://wa.me/${SITE.whatsapp}`} target="_blank" rel="noopener noreferrer" className="pressable inline-flex min-h-14 items-center gap-2 rounded-full border border-ink/25 bg-white/70 px-9 font-medium shadow-card hover:border-gold/50 hover:bg-white">
            <MessageCircle size={18} aria-hidden /> Message us
          </a>
        </div>
      </section>
    </main>
  );
}
