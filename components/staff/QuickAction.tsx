"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, LogIn, LogOut, Sparkles } from "lucide-react";
import { setArrival, setDeparture, setRoomCleaning } from "@/app/staff/actions";
import { nowIST } from "@/lib/time";

/**
 * One-tap staff actions from the list, so the common job does not need
 * opening the booking first: mark arrived / left, or a room cleaned.
 */

const buttonBase =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-5 text-[15px] font-semibold shadow-card transition duration-150 hover:shadow-raised active:scale-[0.97] disabled:cursor-wait disabled:opacity-60 disabled:hover:shadow-card";

function DonePill({ label }: { label: string }) {
  return (
    <span
      role="status"
      className="inline-flex min-h-12 items-center gap-2 rounded-full bg-palm-soft px-5 text-[15px] font-semibold text-palm ring-1 ring-palm/30"
    >
      <span aria-hidden className="grid h-5 w-5 place-items-center rounded-full bg-palm text-white">
        <Check size={13} strokeWidth={3} aria-hidden />
      </span>
      {label}
    </span>
  );
}

export function QuickStayButton({
  bookingId,
  kind,
}: {
  bookingId: string;
  kind: "arrival" | "departure";
}) {
  const router = useRouter();
  const [busy, go] = useTransition();
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  function act() {
    setError("");
    go(async () => {
      const at = nowIST().dt;
      const r = kind === "arrival" ? await setArrival(bookingId, at) : await setDeparture(bookingId, at);
      if (!r.ok) setError(r.error);
      else {
        setDone(true);
        router.refresh();
      }
    });
  }

  if (done) {
    return <DonePill label="Done" />;
  }
  return (
    <span className="inline-flex flex-col items-end gap-1.5">
      <button
        type="button"
        disabled={busy}
        onClick={act}
        className={`${buttonBase} text-white ${kind === "arrival" ? "bg-palm hover:bg-[#35503a]" : "bg-ink hover:bg-navy-2"}`}
      >
        {kind === "arrival" ? <LogIn size={18} aria-hidden /> : <LogOut size={18} aria-hidden />}
        {busy ? "Saving..." : kind === "arrival" ? "Arrived" : "Left"}
      </button>
      {error && (
        <span role="alert" className="max-w-52 rounded-xl bg-rust-soft px-3 py-2 text-right text-xs font-medium leading-snug text-rust">
          {error}
        </span>
      )}
    </span>
  );
}

export function QuickCleanButton({ roomId, afterBookingId }: { roomId: string; afterBookingId?: string }) {
  const router = useRouter();
  const [busy, go] = useTransition();
  const [done, setDone] = useState(false);
  if (done) {
    return <DonePill label="Ready" />;
  }
  return (
    <button
      type="button"
      disabled={busy}
      onClick={() =>
        go(async () => {
          const r = await setRoomCleaning(roomId, "ready", afterBookingId);
          if (r.ok) {
            setDone(true);
            router.refresh();
          }
        })
      }
      className={`${buttonBase} bg-brass text-ink ring-1 ring-gold/30 hover:bg-[#c99334]`}
    >
      <Sparkles size={18} aria-hidden /> {busy ? "Saving..." : "Cleaned"}
    </button>
  );
}
