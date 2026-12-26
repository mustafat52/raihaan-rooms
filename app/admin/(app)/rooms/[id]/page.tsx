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
    <div className="mx-auto max-w-4xl">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link href="/admin/rooms" className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-[#454a40] hover:text-[#22251f]">
          <ArrowLeft size={16} aria-hidden /> All rooms
        </Link>
        <Link href={`/rooms/${room.id}`} target="_blank" className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-[#454a40] hover:text-[#22251f]">
          See it on the website <ExternalLink size={14} aria-hidden />
        </Link>
      </div>
      <h1 className="mb-5 mt-1 border-b border-[#d9d1bf] pb-4 text-[1.65rem] leading-tight">{room.name}</h1>
      <RoomEditor room={room} />
    </div>
  );
}
