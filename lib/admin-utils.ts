import { ADMIN } from "./admin-config";
import { fmtDT, fmtDate, fmtTime, datePart, money, timePart } from "./time";
import type { Booking } from "./types";
import { bookingTotal as pricedBookingTotal } from "./payments";

export { bookingTotal } from "./payments";

/** Turns "98765 43210" or "+91 98765 43210" into digits wa.me accepts. */
export function waNumber(phone: string): string {
  const d = phone.replace(/\D/g, "");
  if (d.length === 10) return `91${d}`;
  if (d.length === 11 && d.startsWith("0")) return `91${d.slice(1)}`;
  return d;
}

export function waLink(phone: string, text: string): string {
  return `https://wa.me/${waNumber(phone)}?text=${encodeURIComponent(text)}`;
}

export function replyText(b: Booking, roomNames: string[], received: number = b.advance): string {
  if (datePart(b.start) === datePart(b.end)) {
    return `${ADMIN.greeting} ${b.name}, this is Raihan Rooms about your daytime request on ${fmtDT(b.start)} to ${fmtTime(timePart(b.end))}.`;
  }
  const stay = `${fmtDate(datePart(b.start))} to ${fmtDate(datePart(b.end))}`;
  if (b.status === "confirmed") {
    const total = pricedBookingTotal(b);
    const lines = [
      `${ADMIN.greeting} ${b.name}, your booking at Raihan Rooms is confirmed.`,
      ``,
      `Room: ${roomNames.join(", ")}`,
      `Check-in: ${fmtDT(b.start)}`,
      `Check-out: ${fmtDT(b.end)}`,
    ];
    if (total != null && total > 0) {
      lines.push(`Total: ${money(total)}`);
      if (received > 0) lines.push(`Received: ${money(received)}`);
      const balance = Math.max(0, total - received);
      lines.push(balance > 0 ? `Balance to pay: ${money(balance)}` : `Fully paid. Thank you.`);
    }
    lines.push(``, `Please carry an ID proof for every guest. Reply here if your arrival time changes.`);
    return lines.join("\n");
  }
  return `${ADMIN.greeting} ${b.name}, this is Raihan Rooms about your request for ${roomNames.join(", ")} (${stay}).`;
}


export function stayLabel(b: Booking): string {
  return `${fmtDT(b.start)} to ${fmtDT(b.end)}`;
}
