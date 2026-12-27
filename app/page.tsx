import Link from "next/link";
import { ArrowRight, BedDouble, CheckCheck, Clock3, Footprints, KeyRound, MapPin, MessageCircle, School } from "lucide-react";
import { SITE } from "@/lib/config";
import AvailabilityBar from "@/components/AvailabilityBar";
import Cover from "@/components/Cover";
import HeroPhoto from "@/components/HeroPhoto";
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
        {/* Mobile: the photograph, clear and sharp, in its own panel. The
            dedicated mobile crop means nothing is upscaled or veiled. */}
        <div className="relative h-[42svh] max-h-[28rem] min-h-[20rem] md:hidden">
          <HeroPhoto alt="The white domes of Mazaar e Saifee and the masjid in Begampura, Surat" eager className="object-cover object-[50%_42%]" />
          <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-deep to-transparent" aria-hidden />
        </div>
        {/* Desktop: cinematic full-bleed photography under a midnight veil. */}
        <div className="absolute inset-0 max-md:hidden" aria-hidden>
          <div className="hero-drift absolute inset-0">
            <HeroPhoto alt="" eager className="object-cover object-[38%_center]" />
          </div>
          <div className="absolute inset-0 bg-gradient-to-r from-deep/95 via-deep/70 to-deep/25" />
          <div className="absolute inset-0 bg-gradient-to-t from-deep via-transparent to-deep/40" />
          <div className="absolute -left-32 top-1/3 h-96 w-96 rounded-full bg-brass/20 blur-3xl" />
        </div>

        <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-5 pb-12 pt-2 md:min-h-[calc(100svh-4.5rem)] md:grid-cols-[minmax(0,1.15fr)_auto] md:px-8 md:pb-44 md:pt-16 lg:gap-20">
          <div className="max-w-2xl">
            <p className="rise-in flex items-center gap-3 text-brass">
              <span className="gold-rule w-12" aria-hidden />
              <span className="eyebrow">Begampura · Surat</span>
            </p>
            <h1 className="rise-in rise-in-1 mt-4 text-[clamp(2.55rem,11vw,3.4rem)] leading-[1.02] md:mt-6 sm:text-7xl lg:text-[6.2rem]">
              Stay close to
              <span className="block italic text-brass">Mazaar e Saifee.</span>
            </h1>
            <p className="rise-in rise-in-2 mt-4 max-w-xl text-base leading-relaxed text-white/85 md:mt-7 md:text-xl">
              A family-run house of quiet rooms in Begampura — Najmi Masjid is 78 metres from our
              door, and Al Jamea-tus-Saifiyah is five minutes on foot.
            </p>
            <div className="rise-in rise-in-3 mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center md:mt-9">
              <Link href="/rooms" className="pressable inline-flex min-h-[52px] items-center justify-center gap-2 rounded-full bg-gradient-to-b from-[#e3b45e] to-brass px-8 font-semibold text-deep shadow-raised hover:brightness-110 md:min-h-14">
                See the rooms <ArrowRight size={18} aria-hidden />
              </Link>
              <Link href="/nearby" className="pressable inline-flex min-h-[52px] items-center justify-center gap-2 rounded-full border border-white/30 px-8 font-medium text-white glass-dark hover:bg-white/10 md:min-h-14 md:border-white/25">
                <MapPin size={18} className="text-brass" aria-hidden /> What is nearby
              </Link>
            </div>
            <p className="rise-in rise-in-3 mt-6 grid gap-2 text-[15px] leading-snug text-white/78 sm:flex sm:flex-wrap sm:items-center sm:gap-x-5 md:mt-7 md:text-sm md:text-white/70">
              <span className="inline-flex items-start gap-2 sm:items-center sm:gap-1.5"><Clock3 size={16} className="mt-0.5 shrink-0 text-brass sm:mt-0" aria-hidden /> Check in &amp; out at any time · 2-hour housekeeping gap between guests</span>
              <span className="inline-flex items-start gap-2 sm:items-center sm:gap-1.5"><MessageCircle size={16} className="mt-0.5 shrink-0 text-brass sm:mt-0" aria-hidden /> Confirmed personally on WhatsApp</span>
            </p>
          </div>

          <div className="relative mx-auto hidden w-full max-w-sm md:mx-0 md:block md:aspect-[4/5] md:h-[min(34rem,calc(100svh-15rem))] md:w-auto md:max-w-none">
            <div className="arch absolute -right-4 top-4 h-full w-full border border-brass/70" aria-hidden />
            <div className="arch relative aspect-[4/5] w-full overflow-hidden shadow-raised ring-1 ring-white/20 md:aspect-auto md:h-full">
              <Photo src="/hero.jpg" alt="The masjid and domed mazaar in Begampura, Surat" sizes="(min-width: 768px) 560px, 100vw" quality={80} className="object-cover object-[38%_center]" />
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

      {/* Booking bar: below the hero on phones, floating over its foot on desktop. */}
      <div className="relative z-20 mx-auto max-w-6xl px-5 pt-6 md:-mt-32 md:px-8 md:pt-0">
        <AvailabilityBar />
      </div>

      <section aria-label="At a glance" className="mx-auto max-w-7xl px-5 pt-10 md:px-8 md:pt-16">
        <ul className="grid grid-cols-2 gap-px overflow-hidden rounded-[1.5rem] border border-line/80 bg-line/70 shadow-card md:rounded-[2rem] lg:grid-cols-4">
          {facts.map((f) => (
            <li key={f.title} className="flex flex-col items-start gap-3 bg-[#fffdf7] p-4 sm:flex-row sm:gap-4 md:bg-gradient-to-b md:from-white md:to-[#fdfbf6] md:p-6">
              <span className="arch-sm grid size-10 shrink-0 place-items-center bg-ink text-brass ring-1 ring-inset ring-brass/35 md:size-12 md:shadow-card">
                <f.icon size={21} aria-hidden />
              </span>
              <span>
                <span className="block font-display text-[1.35rem] leading-tight md:text-2xl md:leading-none">{f.title}</span>
                <span className="mt-1 block text-sm leading-snug text-slate md:mt-1.5">{f.text}</span>
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="mx-auto max-w-7xl px-5 pt-16 md:px-8 md:pt-32">
        <div className="flex flex-wrap items-end justify-between gap-5">
          <div>
            <p className="flex items-center gap-3 text-gold"><span className="gold-rule w-10" aria-hidden /><span className="eyebrow">Rooms & apartments</span></p>
            <h2 className="mt-3 text-[2.35rem] leading-[1.05] md:mt-4 md:text-6xl">Pick a room</h2>
          </div>
          <Link href="/rooms" className="pressable inline-flex min-h-12 items-center gap-2 rounded-full border border-ink/20 bg-white/70 px-6 font-medium shadow-card hover:border-gold/50 hover:bg-white">
            All {ROOMS.length} rooms <ArrowRight size={16} aria-hidden />
          </Link>
        </div>
        <div className="mt-8 grid gap-10 sm:mt-12 sm:grid-cols-3 sm:gap-x-8 sm:gap-y-14">
          {featured.map((r, i) => (
            <Link key={r.id} href={`/rooms/${r.id}`} className={`group block ${i === 1 ? "sm:mt-14" : ""}`}>
              <div className="relative">
                <Cover room={r} sizes="(min-width: 640px) 33vw, 92vw" className="aspect-[4/3] w-full shadow-card transition-transform duration-500 group-hover:-translate-y-1.5 max-sm:rounded-[1.5rem] sm:aspect-[4/5] sm:shadow-raised" />
                <span className="absolute bottom-4 left-4 whitespace-nowrap rounded-full bg-deep/80 px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-white sm:left-1/2 sm:-translate-x-1/2">
                  {r.typeLabel}
                </span>
              </div>
              <h3 className="mt-4 text-[1.65rem] underline-offset-4 group-hover:underline sm:mt-6 sm:text-3xl">{r.name}</h3>
              <p className="mt-1 text-[15px] text-slate sm:mt-1.5 sm:text-sm">Sleeps {r.sleeps} · {r.beds.toLowerCase()} · {r.floor.toLowerCase()}</p>
              <div className="mt-3 border-t border-line pt-3">
                <PriceTag summary={priceSummary(r.id, r.rate, rules, todayIST())} />
              </div>
            </Link>
          ))}
        </div>
      </section>

      <section className="mx-auto mt-16 max-w-7xl px-5 md:mt-32 md:px-8">
        <div className="navy-panel relative overflow-hidden rounded-[1.75rem] px-5 py-10 shadow-card md:rounded-[2.5rem] md:px-12 md:py-16 md:shadow-raised">
          <div className="pointer-events-none absolute -right-20 -top-28 hidden h-72 w-72 rounded-full bg-brass/20 blur-3xl md:block" aria-hidden />
          <div className="relative grid gap-10 md:grid-cols-[0.85fr_1.15fr] md:gap-16">
            <div>
              <p className="flex items-center gap-3 text-brass"><span className="gold-rule w-10" aria-hidden /><span className="eyebrow">How booking works</span></p>
              <h2 className="mt-3 text-[2.35rem] leading-[1.08] md:mt-4 md:text-6xl">Ask on WhatsApp. We confirm.</h2>
              <p className="mt-5 max-w-sm leading-relaxed text-white/75">No accounts, no payment gateways — just a message to the family who runs the rooms.</p>
            </div>
            <ol className="grid gap-7 sm:grid-cols-3 md:gap-8">
              {STEPS.map((s, i) => (
                <li key={s.title} className="border-t border-white/15 pt-5 md:pt-6">
                  <span className="arch-sm grid h-12 w-10 place-items-center bg-white/[0.07] text-brass ring-1 ring-inset ring-brass/35 md:h-14 md:w-12">
                    <s.icon size={22} aria-hidden />
                  </span>
                  <p className="mt-5 text-xs font-bold uppercase tracking-[0.2em] text-brass">Step {i + 1}</p>
                  <h3 className="mt-2 text-[1.4rem] md:text-2xl">{s.title}</h3>
                  <p className="mt-2 text-[15px] leading-relaxed text-white/78 md:text-sm md:text-white/72">{s.text}</p>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      {mosaic.length >= 4 && (
        <section aria-labelledby="inside-h" className="mx-auto mt-16 max-w-7xl px-5 md:mt-32 md:px-8">
          <p className="flex items-center gap-3 text-gold"><span className="gold-rule w-10" aria-hidden /><span className="eyebrow">Inside the house</span></p>
          <h2 id="inside-h" className="mt-3 text-[2.35rem] leading-[1.05] md:mt-4 md:text-6xl">A look inside</h2>
          <div className="mt-7 grid grid-cols-2 gap-2.5 md:mt-10 md:h-[36rem] md:grid-cols-4 md:grid-rows-2 md:gap-4">
            {mosaic.map((m, i) => (
              <Link
                key={m.id}
                href={`/rooms/${m.id}`}
                className={`group relative block overflow-hidden bg-ink shadow-card ${i === 0 ? "col-span-2 aspect-[16/10] rounded-[1.5rem] md:row-span-2 md:aspect-auto md:min-h-80 md:rounded-b-[2rem] md:rounded-t-[999px]" : "aspect-square rounded-[1.25rem] md:aspect-auto md:min-h-48 md:rounded-[1.75rem]"} ${i === 4 ? "max-md:col-span-2 max-md:aspect-[16/7]" : ""}`}
              >
                <Photo src={m.src} alt={m.name} sizes={i === 0 ? "(min-width: 768px) 620px, 92vw" : "(min-width: 768px) 310px, 46vw"} className="object-cover object-[50%_70%] transition-transform duration-700 group-hover:scale-105" />
                <span className="absolute inset-0 bg-gradient-to-t from-deep/70 via-transparent to-transparent" aria-hidden />
                <span className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-3 p-4 font-display text-lg text-white md:p-5 md:text-2xl">
                  {m.name}
                  <ArrowRight size={18} className="shrink-0 text-brass transition-transform duration-300 group-hover:translate-x-1" aria-hidden />
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="relative mt-16 overflow-hidden bg-deep text-white md:mt-32">
        <div className="absolute inset-0 opacity-25 max-md:hidden" aria-hidden>
          <Photo src="/hero.jpg" alt="" sizes="100vw" quality={60} className="object-cover object-[70%_center]" />
          <div className="absolute inset-0 bg-gradient-to-r from-deep via-deep/85 to-deep/40" />
        </div>
        <div className="relative mx-auto grid max-w-7xl gap-9 px-5 py-14 md:grid-cols-[0.8fr_1.2fr] md:gap-20 md:px-8 md:py-28">
          <div>
            <p className="flex items-center gap-3 text-brass"><span className="gold-rule w-10" aria-hidden /><span className="eyebrow">The neighbourhood</span></p>
            <h2 className="mt-3 text-[2.35rem] leading-[1.08] md:mt-4 md:text-6xl">Everything is a short walk</h2>
            <p className="mt-5 max-w-sm leading-relaxed text-white/78">Masjids, halls and the Jamea, measured on foot from our front door.</p>
            <Link href="/nearby" className="pressable mt-8 inline-flex min-h-13 items-center gap-2 rounded-full bg-gradient-to-b from-[#e3b45e] to-brass px-7 py-3.5 font-semibold text-deep shadow-raised hover:brightness-110">
              See all places <ArrowRight size={16} aria-hidden />
            </Link>
          </div>
          <div className="rounded-[1.5rem] border border-white/15 glass-dark p-5 md:rounded-[2rem] md:p-8">
            <WalkRuler limit={6} dark />
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-5 py-16 text-center md:px-8 md:py-32">
        <p className="font-arabic text-3xl text-gold md:text-4xl" lang="ar" dir="rtl">خوش آمديد</p>
        <h2 className="mx-auto mt-4 max-w-3xl text-[2.5rem] leading-[1.05] md:mt-5 md:text-7xl">Planning a visit to Surat?</h2>
        <p className="mx-auto mt-4 max-w-md text-base leading-relaxed text-slate md:mt-5 md:text-lg">Tell us your dates and we will reply on WhatsApp with the room and the rate.</p>
        <div className="mx-auto mt-7 flex max-w-sm flex-col justify-center gap-3 sm:max-w-none sm:flex-row sm:flex-wrap md:mt-9">
          <Link href="/book" className="pressable inline-flex min-h-[52px] items-center justify-center gap-2 rounded-full bg-ink px-9 font-semibold text-white shadow-raised hover:bg-navy-2 md:min-h-14">
            Request a room <ArrowRight size={17} className="text-brass" aria-hidden />
          </Link>
          <a href={`https://wa.me/${SITE.whatsapp}`} target="_blank" rel="noopener noreferrer" className="pressable inline-flex min-h-[52px] items-center justify-center gap-2 rounded-full border border-ink/25 bg-white/70 px-9 font-medium shadow-card hover:border-gold/50 hover:bg-white md:min-h-14">
            <MessageCircle size={18} aria-hidden /> Message us
          </a>
        </div>
      </section>
    </main>
  );
}
