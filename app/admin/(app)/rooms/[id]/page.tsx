import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { getRooms } from "@/lib/data";
import RoomEditor from "@/components/admin/RoomEditor";

export const metadata: Metadata = { title: "Edit room" };
export const dynamic = "force-dynamic";

export default async function EditRoomPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const room = (await getRooms()).find((r) => r.id === id);
  if (!room) notFound();
  return (
    <div className="mx-auto max-w-3xl">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link href="/admin/rooms" className="inline-flex min-h-11 items-center gap-1.5 text-sm text-slate hover:text-ink">
          <ArrowLeft size={16} aria-hidden /> All rooms
        </Link>
        <Link href={`/rooms/${room.id}`} target="_blank" className="inline-flex min-h-11 items-center gap-1.5 text-sm text-slate hover:text-ink">
          See it on the website <ExternalLink size={14} aria-hidden />
        </Link>
      </div>
      <h1 className="mb-6 mt-1 text-4xl md:text-5xl">{room.name}</h1>
      <RoomEditor room={room} />
    </div>
  );
}
