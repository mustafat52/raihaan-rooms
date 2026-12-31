import type { Metadata } from "next";
import Link from "next/link";
import PageIntro from "@/components/PageIntro";
import BookForm from "@/components/BookForm";
import { getPublicData } from "@/lib/public-data";

export const revalidate = 60;

export const metadata: Metadata = { title: "Request a room" };

export default async function BookPage() {
  const { rooms, rules, busy } = await getPublicData();
  return (
    <main>
      <PageIntro title="Request your stay">
        Fill in your details and we will open WhatsApp with your request ready to send. The estimated price is included, and we confirm the final rate with you there.
      </PageIntro>
      <p className="mx-auto max-w-7xl px-5 pt-5 text-center md:px-8">
        <Link
          href="/easy-booking"
          className="inline-flex min-h-11 items-center rounded-full border border-line bg-white px-5 text-base font-semibold text-ink underline-offset-4 hover:underline"
        >
          Finding this difficult? Use the simple form
        </Link>
      </p>
      <BookForm rooms={rooms} rules={rules} busy={busy} />
    </main>
  );
}
