import type { Metadata } from "next";
import PageIntro from "@/components/PageIntro";
import RoomsExplorer from "@/components/RoomsExplorer";
import { getPublicData } from "@/lib/public-data";

export const revalidate = 60;

export const metadata: Metadata = { title: "Rooms" };

export default async function RoomsPage() {
  const { rooms, rules, busy } = await getPublicData();
  return (
    <main>
      <PageIntro title="Our rooms">
        Singles, doubles, family rooms and apartments with a kitchen. Prices are shown for every room. Add one or several to your request.
      </PageIntro>
      <div className="mx-auto max-w-7xl px-5 pb-10 pt-8 md:px-8 md:pb-12 md:pt-10">
        <RoomsExplorer rooms={rooms} rules={rules} busy={busy} />
      </div>
    </main>
  );
}
