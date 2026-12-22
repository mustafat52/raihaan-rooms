import type { Room } from "@/lib/rooms";

// A room "door plate": an arch with the room number in brass, or the room's cover photo inside the same arch.
export default function Cover({ room, className = "", priority = false }: { room: Room; className?: string; priority?: boolean }) {
  const img = room.images[0];
  const long = room.id.length > 4;
  return (
    <div className={`arch relative isolate overflow-hidden bg-ink [container-type:inline-size] ${className}`}>
      {img ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={img}
            alt={`${room.name}, ${room.typeLabel}`}
            loading={priority ? "eager" : "lazy"}
            decoding="async"
            className="h-full w-full object-cover"
          />
          <div className="arch pointer-events-none absolute inset-[7px] border border-brass/70" aria-hidden />
        </>
      ) : (
        <>
          <div className="arch absolute inset-[7px] border border-brass/50" aria-hidden />
          <div className="absolute inset-0 flex flex-col items-center justify-end pb-[14%] text-center">
            <span className={`font-display leading-none text-brass ${long ? "text-[clamp(0.9rem,15cqw,2.2rem)]" : "text-[clamp(1.5rem,34cqw,4rem)]"}`}>
              {room.id.toUpperCase()}
            </span>
            <span className="mt-2 text-[clamp(0.6rem,7cqw,0.8rem)] text-white/60">{room.floor}</span>
          </div>
        </>
      )}
    </div>
  );
}
