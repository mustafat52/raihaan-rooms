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
    `*New booking request: ${SITE.name}*`,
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
    // Children is a required explicit choice, so 0 is stated too.
    `Guests: ${b.adults} adult${b.adults === 1 ? "" : "s"}, ${b.children} child${b.children === 1 ? "" : "ren"}`,
    "",
    "*Rooms*",
    ...(b.daytime ? ["Room to be allotted by the owner"] : []),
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
