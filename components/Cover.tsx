import type { Room } from "@/lib/rooms";
import Photo from "./Photo";

// A room "door plate": an arch with the room number in brass, or the room's cover photo inside the same arch.
export default function Cover({ room, className = "", priority = false, sizes = "(min-width: 768px) 33vw, 70vw" }: { room: Room; className?: string; priority?: boolean; sizes?: string }) {
  const img = room.images[0];
  const long = room.id.length > 4;
  return (
    <div className={`arch relative isolate overflow-hidden bg-ink [container-type:inline-size] ${className}`}>
      {img ? (
        <>
          <Photo src={img} alt={`${room.name}, ${room.typeLabel}`} sizes={sizes} quality={78} priority={priority} className="object-cover" />
          <div className="arch pointer-events-none absolute inset-[7px] border border-brass/70 max-sm:rounded-[1.15rem]" aria-hidden />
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
