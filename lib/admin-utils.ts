import { replyText as buildReplyText } from "./confirmation-message";
import { fmtDT } from "./time";
import type { Booking, ConfirmationMessageSettings } from "./types";

export { bookingTotal } from "./payments";
export { confirmationText } from "./confirmation-message";
export { cancellationText } from "./cancellation";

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

export function replyText(
  b: Booking,
  roomNames: string[],
  received: number = b.advance,
  settings?: ConfirmationMessageSettings,
): string {
  return buildReplyText(b, roomNames, received, settings);
}

export function stayLabel(b: Booking): string {
  return `${fmtDT(b.start)} to ${fmtDT(b.end)}`;
}
