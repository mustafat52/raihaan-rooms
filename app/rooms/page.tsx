import type { Metadata } from "next";
import PageIntro from "@/components/PageIntro";
import RoomsExplorer from "@/components/RoomsExplorer";
import { getPublicData } from "@/lib/public-data";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Rooms" };

export default async function RoomsPage() {
  const { rooms, rules, busy, dayPct } = await getPublicData();
  return (
    <main>
      <PageIntro title="Our rooms">
        Singles, doubles, family rooms and apartments with a kitchen. Prices are shown for every room. Add one or several to your request.
      </PageIntro>
      <div className="mx-auto max-w-6xl px-5 pb-8 pt-10">
        <RoomsExplorer rooms={rooms} rules={rules} busy={busy} dayPct={dayPct} />
      </div>
    </main>
  );
}
