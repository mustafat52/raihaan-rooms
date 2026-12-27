import { MapPin } from "lucide-react";
import { PLACES, type Place } from "@/lib/places";

const MAX = 600; // metres at the far end of the ruler

// Each place sits on a line at its real walking distance from the front door.
export default function WalkRuler({ limit, dark = false, places, showOrigin = true }: { limit?: number; dark?: boolean; places?: Place[]; showOrigin?: boolean }) {
  const list = (places ?? PLACES).filter((p) => p.meters !== null).slice(0, limit);
  const text = dark ? "text-white" : "text-ink";
  const muted = dark ? "text-white/60" : "text-slate";
  const track = dark ? "border-white/25" : "border-ink/25";
  const dot = dark ? "bg-brass" : "bg-ink";
  return (
    <div>
      {showOrigin && (
        <div className={`mb-1 flex items-center gap-2 text-sm font-medium ${dark ? "text-brass" : "text-gold"}`}>
          <MapPin size={16} aria-hidden /> Raihan Rooms
          <span className={`ml-auto font-normal ${muted}`}>600 m</span>
        </div>
      )}
      <ol>
        {list.map((p) => (
          <li key={p.name} className="py-3">
            <div className="flex items-baseline justify-between gap-4">
              <span className={`font-display text-base leading-tight md:text-xl ${text}`}>{p.name}</span>
              <span className={`shrink-0 text-[13px] tabular-nums md:text-sm ${muted}`}>
                {p.walkMins} min · {p.meters} m
              </span>
            </div>
            <div className="relative mt-2.5 h-2" role="img" aria-label={`${p.meters} metres from Raihan Rooms`}>
              <div className={`absolute inset-x-0 top-1/2 border-t border-dashed ${track}`} />
              <div className={`absolute left-0 top-1/2 h-0.5 -translate-y-1/2 ${dark ? "bg-brass" : "bg-gold"}`} style={{ width: `${(p.meters! / MAX) * 100}%` }} />
              <div className={`absolute top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full ${dot}`} style={{ left: `${(p.meters! / MAX) * 100}%` }} />
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
