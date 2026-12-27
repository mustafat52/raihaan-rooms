import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Check } from "lucide-react";
import { ROOMS as ALL_ROOMS } from "@/lib/rooms";
import { getPublicData } from "@/lib/public-data";
import Cover from "@/components/Cover";
import RoomPanel from "@/components/RoomPanel";
import PriceCalendar from "@/components/PriceCalendar";
import RoomGallery from "@/components/RoomGallery";

export const revalidate = 60;

// Built ahead of time and refreshed every minute, so a room page opens straight from the cache.
export async function generateStaticParams() {
  return ALL_ROOMS.map((r) => ({ id: r.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const room = (await getPublicData()).rooms.find((r) => r.id === id);
  return { title: room ? `${room.name}, ${room.typeLabel}` : "Room" };
}

export default async function RoomPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { rooms: ROOMS, rules, busy } = await getPublicData();
  const room = ROOMS.find((r) => r.id === id);
  if (!room) notFound();

  const specs: [string, string][] = [
    ["Floor", room.floor],
    ["Sleeps", `${room.sleeps} guests`],
    ["Beds", room.beds],
    ["Bathroom", room.bathroom],
    ["Kitchen", room.kitchen ? "Yes" : "No"],
    ["Air conditioning", room.ac ? "Yes" : "No"],
    ["Television", room.tv ? "Yes" : "No"],
  ];

  const i = ROOMS.findIndex((r) => r.id === room.id);
  const next = ROOMS[(i + 1) % ROOMS.length];

  return (
    <main className="mx-auto max-w-7xl px-5 pb-8 pt-4 md:px-8 md:pt-6">
      <Link href="/rooms" className="inline-flex min-h-11 items-center gap-1.5 text-sm text-slate hover:text-ink">
        <ArrowLeft size={16} aria-hidden /> All rooms
      </Link>

      <div className="mt-2 grid grid-cols-1 gap-8 md:mt-3 md:gap-10 lg:grid-cols-[1.5fr_1fr] lg:gap-x-12 lg:gap-y-0">
        <div className="min-w-0 lg:col-start-1 lg:row-start-1">
          <div className="flex items-end gap-6 md:gap-10">
            {room.images.length === 0 && <Cover room={room} priority className="aspect-[4/5] w-32 shrink-0 md:w-52" />}
            <div className="pb-1">
              <p className="eyebrow text-gold">{room.typeLabel}</p>
              <h1 className="mt-1.5 text-[2.6rem] leading-[1.02] md:mt-2 md:text-7xl">{room.name}</h1>
            </div>
          </div>
          {room.images.length > 0 && (
            <div className="mt-5 md:mt-6">
              <RoomGallery images={room.images} name={room.name} />
            </div>
          )}
          <p className="mt-6 max-w-xl text-base leading-relaxed text-slate md:mt-8 md:text-lg">{room.description}</p>

        </div>

        {/* On a phone the availability check comes straight after the photos, before the long details. */}
        <div className="lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <RoomPanel room={room} rules={rules} busy={busy} />
        </div>

        <div className="min-w-0 lg:col-start-1 lg:row-start-2 lg:mt-12">
          <PriceCalendar room={room} rules={rules} busy={busy} />

          <h2 className="mt-10 text-[2rem] md:mt-14 md:text-4xl">At a glance</h2>
          <dl className="mt-4 max-w-xl">
            {specs.map(([k, v]) => (
              <div key={k} className="flex items-baseline gap-3 py-2">
                <dt className="text-slate">{k}</dt>
                <span className="flex-1 translate-y-[-3px] border-b border-dotted border-ink/30" aria-hidden />
                <dd className="font-medium">{v}</dd>
              </div>
            ))}
          </dl>

          <h2 className="mt-10 text-[2rem] md:mt-14 md:text-4xl">In the room</h2>
          <ul className="mt-4 grid max-w-xl gap-x-8 gap-y-2.5 sm:grid-cols-2">
            {room.amenities.map((a) => (
              <li key={a} className="flex items-center gap-2.5">
                <Check size={16} className="shrink-0 text-gold" aria-hidden /> {a}
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="mt-12 flex items-center justify-between gap-4 border-t border-line pt-6 md:mt-16">
        <p className="text-slate">Next room</p>
        <Link href={`/rooms/${next.id}`} className="flex min-h-11 items-center font-display text-2xl underline-offset-4 hover:underline md:text-3xl">
          {next.name}
        </Link>
      </div>
    </main>
  );
}
