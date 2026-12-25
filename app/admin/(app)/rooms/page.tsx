import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, EyeOff, ImageOff, Images } from "lucide-react";
import { getRooms } from "@/lib/data";
import { money } from "@/lib/time";
import { PageTitle } from "@/components/admin/Bits";

export const metadata: Metadata = { title: "Rooms" };
export const dynamic = "force-dynamic";

export default async function RoomsPage() {
  const rooms = await getRooms();
  const hidden = rooms.filter((r) => !r.active).length;
  return (
    <div className="mx-auto max-w-3xl">
      <PageTitle title="Rooms" />
      <p className="-mt-3 mb-4 text-slate">Tap a room to change its details and photos. Changes show on the website straight away.</p>
      <p className="mb-5 flex flex-wrap gap-2 text-sm">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-brass/50 bg-amber-soft px-3 py-1 font-medium text-gold">
          <span className="h-1.5 w-1.5 rounded-full bg-brass" aria-hidden />
          {rooms.length} {rooms.length === 1 ? "room" : "rooms"}
        </span>
        {hidden > 0 && (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-3 py-1 font-medium text-slate shadow-card">
            <EyeOff size={14} aria-hidden />
            {hidden} hidden from website
          </span>
        )}
      </p>
      <ul className="space-y-3">
        {rooms.map((r) => (
          <li key={r.id}>
            <Link
              href={`/admin/rooms/${r.id}`}
              className="flex items-center gap-4 rounded-3xl border border-line bg-gradient-to-b from-white to-[#fdfbf7] p-3.5 shadow-card transition hover:-translate-y-0.5 hover:shadow-raised active:translate-y-0 active:scale-[0.99]"
            >
              <span className="arch-sm grid h-20 w-16 shrink-0 place-items-center overflow-hidden bg-sand text-slate shadow-card ring-1 ring-line">
                {r.images[0] ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={r.images[0]} alt="" loading="lazy" decoding="async" width={64} height={80} className="h-full w-full object-cover" />
                ) : (
                  <span className="grid h-full w-full place-items-center bg-gradient-to-b from-amber-soft to-sand-2" aria-hidden>
                    <span className="arch grid h-12 w-9 place-items-center border border-b-0 border-brass/70 text-gold">
                      <ImageOff size={17} aria-hidden />
                    </span>
                  </span>
                )}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-lg font-semibold leading-tight tracking-tight">{r.name}</span>
                <span className="mt-0.5 block truncate text-sm text-slate">{r.typeLabel}</span>
                <span className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5">
                  {r.baseRate ? (
                    <span className="text-sm text-slate">
                      <span className="font-display text-xl leading-none text-ink">{money(r.baseRate)}</span> a night
                    </span>
                  ) : (
                    <span className="text-sm font-medium text-gold">No price yet</span>
                  )}
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-sand-2 px-2 py-0.5 text-xs font-medium text-slate">
                    <Images size={13} aria-hidden />
                    {r.images.length} {r.images.length === 1 ? "photo" : "photos"}
                  </span>
                  {!r.active && (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-sand px-2 py-0.5 text-xs font-medium text-slate">
                      <span className="h-1.5 w-1.5 rounded-full bg-slate" aria-hidden />
                      <EyeOff size={12} aria-hidden />
                      Hidden from website
                    </span>
                  )}
                </span>
              </span>
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-sand-2 text-slate" aria-hidden>
                <ChevronRight size={18} aria-hidden />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
