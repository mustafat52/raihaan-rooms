"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, LogIn, LogOut } from "lucide-react";
import { setArrival, setDeparture, setRoomCleaning } from "@/app/staff/actions";
import { nowIST } from "@/lib/time";

/**
 * One-tap staff actions from the list, so the common job does not need
 * opening the booking first: mark arrived / left, or a room cleaned.
 */

const buttonBase =
  "inline-flex min-h-12 min-w-32 items-center justify-center gap-2 rounded-lg border px-5 text-[15px] font-semibold transition duration-150 active:bg-[#171a15] disabled:cursor-wait disabled:opacity-60";

function DonePill({ label }: { label: string }) {
  return (
    <span
      role="status"
      className="ops-status min-h-12 rounded-lg border border-[#b9c4b2] bg-[#eef0e6] px-4 text-[15px] text-[#3d5c40]"
    >
      <Check size={17} strokeWidth={2.6} aria-hidden />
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
        className={`${buttonBase} border-[#22251f] bg-[#22251f] text-white hover:bg-[#34382f]`}
      >
        {kind === "arrival" ? <LogIn size={18} aria-hidden /> : <LogOut size={18} aria-hidden />}
        {busy ? "Saving..." : kind === "arrival" ? "Arrived" : "Left"}
      </button>
      {error && (
        <span role="alert" className="max-w-52 rounded-lg border border-[#d8a99d] bg-[#f7e9e4] px-3 py-2 text-right text-xs font-medium leading-snug text-[#8f3d31]">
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
      className={`${buttonBase} border-[#7c5a12] bg-[#7c5a12] text-white hover:bg-[#684c0f]`}
    >
      <Check size={18} aria-hidden /> {busy ? "Saving..." : "Cleaned"}
    </button>
  );
}
