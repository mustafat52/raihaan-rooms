import type { Metadata } from "next";
import PageIntro from "@/components/PageIntro";
import BookForm from "@/components/BookForm";
import { getPublicData } from "@/lib/public-data";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Request a room" };

export default async function BookPage() {
  const { rooms, rules, busy, dayPct } = await getPublicData();
  return (
    <main>
      <PageIntro title="Request your stay">
        Fill in your details and we will open WhatsApp with your request ready to send. The estimated price is included, and we confirm the final rate with you there.
      </PageIntro>
      <BookForm rooms={rooms} rules={rules} busy={busy} dayPct={dayPct} />
    </main>
  );
}
