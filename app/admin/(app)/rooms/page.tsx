import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { getRooms } from "@/lib/data";
import { money } from "@/lib/time";
import { PageTitle } from "@/components/admin/Bits";

export const metadata: Metadata = { title: "Rooms" };
export const dynamic = "force-dynamic";

export default async function RoomsPage() {
  const rooms = await getRooms();
  const hidden = rooms.filter((r) => !r.active).length;
  return (
    <div className="mx-auto max-w-4xl">
      <PageTitle title="Rooms" />
      <p className="-mt-2 mb-4 text-sm text-[#5f6459]">
        {rooms.length} {rooms.length === 1 ? "room" : "rooms"}
        {hidden > 0 ? ` · ${hidden} hidden from website` : ""}. Open a room to change its details and photos; changes show on the website straight away.
      </p>
      <ul className="ops-register">
        {rooms.map((r) => (
          <li key={r.id}>
            <Link href={`/admin/rooms/${r.id}`} className="ops-row grid grid-cols-[3.5rem_minmax(0,1fr)_auto] items-center gap-3 bg-[#fffdf7] px-3 py-2.5 sm:grid-cols-[4rem_8rem_minmax(0,1fr)_8rem_auto]">
              <span className="block h-12 w-14 overflow-hidden rounded-md bg-[#e9e2d2] sm:h-14 sm:w-16">
                {r.images[0] ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={r.images[0]} alt="" loading="lazy" decoding="async" width={64} height={56} className="h-full w-full object-cover" />
                ) : (
                  <span className="grid h-full w-full place-items-center text-xs font-semibold text-[#7a7e72]">No photo</span>
                )}
              </span>
              <span className="min-w-0">
                <span className="block truncate font-semibold">{r.name}</span>
                <span className="mt-0.5 block truncate text-sm text-[#5f6459]">{r.floor} · {r.typeLabel} · sleeps {r.sleeps}</span>
                <span className="mt-0.5 block text-sm text-[#5f6459] sm:hidden">
                  {r.baseRate ? `${money(r.baseRate)} a night` : "No price yet"} · {r.images.length} photo{r.images.length === 1 ? "" : "s"}
                  {!r.active ? " · Hidden" : ""}
                </span>
              </span>
              <span className="hidden text-sm text-[#5f6459] sm:block">{r.images.length} photo{r.images.length === 1 ? "" : "s"}</span>
              <span className="hidden text-right text-sm sm:block">
                {r.baseRate ? <><b className="font-semibold tabular-nums">{money(r.baseRate)}</b> <span className="text-[#5f6459]">/ night</span></> : <span className="font-medium text-[#7c5a12]">No price yet</span>}
                {!r.active && <span className="ops-status mt-1 justify-end text-[#5f6459]">Hidden</span>}
              </span>
              <ChevronRight size={18} aria-hidden className="shrink-0 text-[#7a7e72]" />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
