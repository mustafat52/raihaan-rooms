import { SITE } from "./config";
import { hijriLabel, nightsBetween, prettyDate } from "./hijri";
import type { Room } from "./rooms";
import { fmtTime } from "./time";

export type BookingRequest = {
  name: string;
  phone: string;
  its: string;
  city: string;
  checkIn: string;
  checkOut: string;
  arrival: string;
  departure: string;
  /** A few hours in the day, no overnight stay. No room is chosen; the owner allots one. */
  daytime?: boolean;
  /** Simple form (/easy-booking): no room chosen, approximate times, owner calls. */
  simple?: boolean;
  approxArrival?: string;
  approxLeaving?: string | null;
  needs?: string[];
  adults: number;
  children: number;
  rooms: Room[];
  /** Price estimate per room for the stay, from the owner's price list. */
  estimates: { roomId: string; total: number | null }[];
  total: number | null;
  notes: string;
};

const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;

export function buildMessage(b: BookingRequest): string {
  const nights = nightsBetween(b.checkIn, b.checkOut);
  const line = (label: string, value: string) => (value ? `${label}: ${value}` : "");

  const lines = [
    b.simple ? `*New simple-form request: ${SITE.name}*` : `*New booking request: ${SITE.name}*`,
    ...(b.simple ? ["Guest used the simple form and did not choose a room. Please allot a room and call them."] : []),
    "",
    line("Name", b.name),
    line("WhatsApp", b.phone),
    line("ITS", b.its),
    line("From", b.city),
    "",
    ...(b.daytime
      ? [
          `*Daytime only (no overnight stay)*`,
          `Date: ${prettyDate(b.checkIn)} (${hijriLabel(b.checkIn)})`,
          line("Arrive", b.arrival ? fmtTime(b.arrival) : ""),
          line("Leave", b.departure ? fmtTime(b.departure) : ""),
        ]
      : [
          `Check-in: ${prettyDate(b.checkIn)} (${hijriLabel(b.checkIn)})`,
          `Check-out: ${prettyDate(b.checkOut)} (${hijriLabel(b.checkOut)})`,
          `Nights: ${nights}`,
          line("Arrival time", b.arrival ? fmtTime(b.arrival) : ""),
          line("Check-out time", b.departure ? fmtTime(b.departure) : ""),
        ]),
    ...(b.simple && b.approxArrival
      ? [line("Approx arrival", `${b.approxArrival} — confirm exact time on the call`)]
      : []),
    ...(b.simple
      ? [
          b.approxLeaving
            ? line("Approx leaving (same day)", `${b.approxLeaving} — confirm exact time on the call`)
            : "Leaving day only was given — confirm exact leaving time on the call",
        ]
      : []),
    // Children is a required explicit choice, so 0 is stated too.
    `Guests: ${b.adults} adult${b.adults === 1 ? "" : "s"}, ${b.children} child${b.children === 1 ? "" : "ren"}`,
    ...(b.needs?.length ? [line("Needs", b.needs.join(", "))] : []),
    "",
    "*Rooms*",
    ...(b.rooms.length === 0 ? ["Room to be allotted by the owner"] : []),
    ...b.rooms.map((r) => {
      const t = b.estimates.find((e) => e.roomId === r.id)?.total;
      return `- ${r.name} (${r.typeLabel})${t != null ? `: ${inr(t)}` : ""}`;
    }),
    b.total != null ? `\n*Estimated total: ${inr(b.total)}* (final rate to be confirmed)` : "",
    b.notes ? `\n*Notes*\n${b.notes}` : "",
  ];

  return lines.filter((l, i) => l !== "" || lines[i - 1] !== "").join("\n").trim();
}

export function whatsappUrl(message: string): string {
  return `https://wa.me/${SITE.whatsapp}?text=${encodeURIComponent(message)}`;
}
