import type { Metadata } from "next";
import { Shirt } from "lucide-react";
import LaundryForm from "@/components/LaundryForm";
import { SITE } from "@/lib/config";
import { getRooms } from "@/lib/data";

export const metadata: Metadata = {
  title: "Laundry entry",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

export default async function LaundaryPage() {
  const rooms = (await getRooms()).map((r) => ({ id: r.id, name: r.name }));
  return (
    <main className="min-h-dvh bg-[#f7f2e7] px-4 py-6 text-[#22251f] sm:py-10">
      <div className="mx-auto w-full max-w-xl">
        <header className="mb-5 text-center">
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-[#8a6d2f]">{SITE.name} · Surat</p>
          <h1 className="mt-2 flex items-center justify-center gap-2.5 text-3xl sm:text-4xl">
            <Shirt size={30} aria-hidden /> Laundry entry
          </h1>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-[#5f6459]">
            Enter the room, one guest name and phone number, and all clothes being taken.
          </p>
        </header>
        <LaundryForm rooms={rooms} />
      </div>
    </main>
  );
}
