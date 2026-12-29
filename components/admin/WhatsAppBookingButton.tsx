"use client";

import { MessageCircle, TriangleAlert } from "lucide-react";
import { replyText, waLink } from "@/lib/admin-utils";
import { bookingTotal } from "@/lib/payments";
import type { Booking, ConfirmationMessageSettings } from "@/lib/types";
import { btnLight } from "./Bits";

/**
 * The one admin WhatsApp action for a booking. Confirmed bookings are labelled
 * "Send confirmation" and open the exact confirmation format in WhatsApp;
 * nothing is sent automatically.
 */
export default function WhatsAppBookingButton({
  booking,
  roomNames,
  received,
  settings,
  className = "",
  compact = false,
}: {
  booking: Booking;
  roomNames: string[];
  received: number;
  settings: ConfirmationMessageSettings;
  className?: string;
  compact?: boolean;
}) {
  const confirmed = booking.status === "confirmed";
  const cancelled = booking.status === "cancelled";
  const unpriced = confirmed && bookingTotal(booking) == null;

  if (!booking.phone) {
    if (compact) {
      return (
        <span
          title="No WhatsApp number on this booking"
          aria-label={`Cannot send ${cancelled ? "cancellation" : "confirmation"} to ${booking.name}: no WhatsApp number on this booking`}
          className={`flex w-12 shrink-0 items-center justify-center border-l border-[#e3dbc8] text-[#b07d1e] ${className}`}
        >
          <TriangleAlert size={20} aria-hidden />
        </span>
      );
    }
    return (
      <span className={`${btnLight} cursor-not-allowed !bg-[#fbf3df] text-[#7c5a12] ${className}`} aria-disabled="true">
        <TriangleAlert size={16} aria-hidden /> No WhatsApp number
      </span>
    );
  }

  const label = confirmed ? "Send confirmation" : cancelled ? "Send cancellation" : "WhatsApp";
  return (
    <a
      href={waLink(booking.phone, replyText(booking, roomNames, received, settings))}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={
        confirmed
          ? `Send confirmation to ${booking.name} on WhatsApp`
          : cancelled
            ? `Send cancellation to ${booking.name} on WhatsApp`
            : `Reply to ${booking.name} on WhatsApp`
      }
      title={unpriced ? "Price not set yet — the message will say Total: To be confirmed" : undefined}
      onClick={(e) => {
        if (
          unpriced &&
          !window.confirm(
            "Price is not set yet. The confirmation will say “Total: To be confirmed” and will not show a balance. Open WhatsApp anyway?",
          )
        ) {
          e.preventDefault();
        }
      }}
      className={
        compact
          ? `flex w-12 shrink-0 items-center justify-center border-l border-[#e3dbc8] text-[#3d5c40] hover:bg-[#eef0e6] ${className}`
          : `${btnLight} text-[#3d5c40] ${className}`
      }
    >
      <MessageCircle size={compact ? 20 : 16} aria-hidden />
      {!compact && label}
    </a>
  );
}
