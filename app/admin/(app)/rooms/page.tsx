import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, ImageOff } from "lucide-react";
import { getRooms } from "@/lib/data";
import { money } from "@/lib/time";
import { PageTitle } from "@/components/admin/Bits";

export const metadata: Metadata = { title: "Rooms" };
export const dynamic = "force-dynamic";

export default async function RoomsPage() {
  const rooms = await getRooms();
  return (
    <div className="mx-auto max-w-3xl">
      <PageTitle title="Rooms" />
      <p className="-mt-3 mb-5 text-slate">Tap a room to change its details and photos. Changes show on the website straight away.</p>
      <ul className="space-y-2">
        {rooms.map((r) => (
          <li key={r.id}>
            <Link href={`/admin/rooms/${r.id}`} className="flex items-center gap-4 rounded-2xl border border-line bg-white p-3 hover:bg-sand-2">
              <span className="grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-xl bg-sand text-slate">
                {r.images[0] ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={r.images[0]} alt="" className="h-full w-full object-cover" />
                ) : (
                  <ImageOff size={20} aria-hidden />
                )}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-medium">{r.name}</span>
                <span className="block truncate text-sm text-slate">
                  {r.typeLabel} · {r.baseRate ? `${money(r.baseRate)} a night` : "No price yet"} · {r.images.length} {r.images.length === 1 ? "photo" : "photos"}
                </span>
                {!r.active && <span className="mt-1 inline-block rounded-full bg-sand px-2 py-0.5 text-xs text-slate">Hidden from website</span>}
              </span>
              <ChevronRight size={18} className="shrink-0 text-slate" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
