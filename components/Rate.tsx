import type { Room } from "@/lib/rooms";

export default function Rate({ room, large = false }: { room: Room; large?: boolean }) {
  if (room.rate === null) return <span className="text-sm text-slate">Rate on request</span>;
  return (
    <span>
      <span className={`font-display ${large ? "text-4xl" : "text-2xl"}`}>
        ₹{room.rate.toLocaleString("en-IN")}
      </span>
      <span className="text-sm text-slate"> a night</span>
    </span>
  );
}
