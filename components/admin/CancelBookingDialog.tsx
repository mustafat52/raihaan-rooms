"use client";

import { useEffect, useRef, useState } from "react";
import { TriangleAlert, X } from "lucide-react";
import { refundFor, stillToCollectFor, type CancellationInput } from "@/lib/cancellation";
import { fmtDT, money } from "@/lib/time";
import { CANCELLATION_REASONS, PAYMENT_METHODS } from "@/lib/types";
import { btnDark, btnLight, field } from "./Bits";

export type CancelPreview = {
  name: string;
  phone: string;
  roomNames: string[];
  start: string;
  end: string;
  /** Null when the booking was never priced. */
  total: number | null;
  received: number;
  status: "pending" | "confirmed";
};

export type ArrivedState = "none" | "arrived" | "departed";

/**
 * The one cancellation flow: reason, charge, refund and the WhatsApp wording
 * choice, in a mobile-first sheet. Used from the bookings list and from the
 * booking editor when the status is set to Cancelled.
 */
export default function CancelBookingDialog({
  preview,
  today,
  arrivedState = "none",
  onClose,
  onConfirm,
}: {
  preview: CancelPreview;
  today: string;
  arrivedState?: ArrivedState;
  onClose: () => void;
  onConfirm: (input: CancellationInput) => Promise<{ ok: true } | { ok: false; error: string }>;
}) {
  const [reason, setReason] = useState<string>("");
  const [note, setNote] = useState("");
  const [chargeText, setChargeText] = useState("0");
  const [refundStatus, setRefundStatus] = useState<"pending" | "refunded">("pending");
  const [refundMethod, setRefundMethod] = useState<string>("UPI");
  const [refundDate, setRefundDate] = useState(today);
  const [refundReference, setRefundReference] = useState("");
  const [includeReason, setIncludeReason] = useState(false);
  const includeTouched = useRef(false);
  const [override, setOverride] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const firstRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    firstRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  const charge = Math.max(0, Math.round(Number(chargeText) || 0));
  const refund = refundFor(preview.received, charge);
  const still = stillToCollectFor(preview.received, charge);
  const canSubmit = Boolean(reason) && (arrivedState !== "arrived" || override) && !busy;

  function pickReason(r: string) {
    setReason(r);
    // "Guest requested" is safe to share by default; internal reasons are not.
    if (!includeTouched.current) setIncludeReason(r === "Guest requested");
  }

  async function submit() {
    setError("");
    setBusy(true);
    const r = await onConfirm({
      reason,
      note,
      charge,
      refundStatus: refund > 0 ? refundStatus : "none",
      refundMethod,
      refundDate,
      refundReference,
      includeReasonInMessage: includeReason,
      arrivedOverride: override,
    });
    setBusy(false);
    if (!r.ok) setError(r.error);
  }

  const lbl = "mb-1.5 block text-sm font-medium";

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="presentation">
      <button aria-label="Close cancel dialog" className="absolute inset-0 h-full w-full bg-black/40" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="cancel-booking-title"
        className="relative max-h-[92svh] w-full max-w-lg overflow-y-auto rounded-t-2xl border border-[#b9ae94] bg-[#fffdf7] p-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-xl sm:rounded-2xl sm:p-5"
      >
        <div className="flex items-start justify-between gap-3">
          <h2 id="cancel-booking-title" className="text-lg font-semibold text-[#22251f]">
            Cancel booking
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="grid h-11 w-11 shrink-0 place-items-center rounded-lg text-[#454a40] hover:bg-[#faf6ea]"
          >
            <X size={20} aria-hidden />
          </button>
        </div>

        <div className="mt-2 rounded-lg border border-[#e3dbc8] bg-[#faf6ea] px-3.5 py-3 text-sm leading-relaxed">
          <p className="font-semibold">{preview.name}</p>
          <p>{preview.roomNames.length ? preview.roomNames.join(", ") : "Room to be allotted"}</p>
          <p>
            Check-in {fmtDT(preview.start)} → Check-out {fmtDT(preview.end)}
          </p>
          <p>
            Total {preview.total == null ? "To be confirmed" : money(preview.total)} · Received {money(preview.received)}
          </p>
          <p className="mt-1 font-medium text-[#8f3d31]">
            {preview.status === "confirmed"
              ? "The room will be freed immediately and can be booked by someone else."
              : "This request will be closed. No room was locked for it."}
          </p>
          {preview.roomNames.length > 1 && (
            <p className="mt-1 text-[#5f6459]">
              This cancels the whole booking. To cancel only one room, close this, open Edit and untick that room.
            </p>
          )}
          {!preview.phone && (
            <p className="mt-1 font-medium text-[#7c5a12]">
              No WhatsApp number on this booking — the cancellation will save, but the message cannot be sent.
            </p>
          )}
        </div>

        {arrivedState === "arrived" && (
          <div className="mt-3 rounded-lg border border-[#d8a99d] bg-[#f7e9e4] px-3.5 py-3 text-sm leading-relaxed text-[#8f3d31]">
            <p className="flex items-center gap-2 font-semibold">
              <TriangleAlert size={17} aria-hidden /> The guest has already arrived
            </p>
            <p className="mt-1">
              Cancelling removes the whole booking. If the guest is simply leaving early, close this and edit the
              departure time instead.
            </p>
            <label className="mt-2.5 flex min-h-11 cursor-pointer items-center gap-2.5 font-medium">
              <input
                type="checkbox"
                className="h-5 w-5 shrink-0 accent-[#8f3d31]"
                checked={override}
                onChange={(e) => setOverride(e.target.checked)}
              />
              I understand — cancel the whole booking anyway
            </label>
          </div>
        )}
        {arrivedState === "departed" && (
          <p className="mt-3 rounded-lg border border-[#e3dbc8] bg-[#faf6ea] px-3.5 py-3 text-sm text-[#5f6459]">
            The guest has already departed, so this cancellation is a record correction.
          </p>
        )}

        <fieldset className="mt-4">
          <legend className={lbl}>Reason for cancelling</legend>
          <div className="grid grid-cols-2 gap-2">
            {CANCELLATION_REASONS.map((r, i) => (
              <button
                key={r}
                ref={i === 0 ? firstRef : undefined}
                type="button"
                aria-pressed={reason === r}
                onClick={() => pickReason(r)}
                className={`min-h-11 rounded-lg border px-3 py-2 text-left text-sm font-medium ${
                  reason === r
                    ? "border-[#22251f] bg-[#22251f] text-white"
                    : "border-[#c9bfa6] bg-white hover:bg-[#faf6ea]"
                }`}
              >
                {r}
              </button>
            ))}
          </div>
        </fieldset>

        <div className="mt-4">
          <label className={lbl} htmlFor="cancel-note">
            Note <span className="font-normal text-[#5f6459]">(optional, internal only — never sent to the guest)</span>
          </label>
          <textarea id="cancel-note" rows={2} className={field} value={note} onChange={(e) => setNote(e.target.value)} />
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3">
          <div>
            <label className={lbl} htmlFor="cancel-charge">
              Cancellation charge ₹
            </label>
            <input
              id="cancel-charge"
              type="number"
              min={0}
              inputMode="numeric"
              className={field}
              value={chargeText}
              onChange={(e) => setChargeText(e.target.value)}
            />
          </div>
          <div aria-live="polite" className="rounded-lg border border-[#e3dbc8] bg-[#faf6ea] px-3.5 py-2.5">
            {still > 0 ? (
              <>
                <p className="text-xs font-semibold uppercase tracking-wide text-[#5f6459]">Still to collect</p>
                <p className="mt-0.5 text-xl font-semibold tabular-nums text-[#8f3d31]">{money(still)}</p>
                <p className="text-xs text-[#5f6459]">Charge is more than the {money(preview.received)} received.</p>
              </>
            ) : refund > 0 ? (
              <>
                <p className="text-xs font-semibold uppercase tracking-wide text-[#5f6459]">Refund to guest</p>
                <p className="mt-0.5 text-xl font-semibold tabular-nums">{money(refund)}</p>
                <p className="text-xs text-[#5f6459]">
                  {money(preview.received)} received − {money(charge)} charge
                </p>
              </>
            ) : (
              <>
                <p className="text-xs font-semibold uppercase tracking-wide text-[#5f6459]">Refund</p>
                <p className="mt-0.5 text-xl font-semibold">No refund due</p>
              </>
            )}
          </div>
        </div>

        {refund > 0 && (
          <fieldset className="mt-4">
            <legend className={lbl}>Refund of {money(refund)}</legend>
            <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Refund state">
              {(
                [
                  ["pending", "Refund pending"],
                  ["refunded", "Refunded now"],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  role="radio"
                  aria-checked={refundStatus === key}
                  onClick={() => setRefundStatus(key)}
                  className={`min-h-11 rounded-lg border px-3 py-2 text-sm font-medium ${
                    refundStatus === key
                      ? "border-[#3d5c40] bg-[#eef0e6] font-semibold"
                      : "border-[#c9bfa6] bg-white hover:bg-[#faf6ea]"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            {refundStatus === "refunded" && (
              <div className="mt-3 grid grid-cols-2 gap-3">
                <div>
                  <label className={lbl} htmlFor="refund-method">
                    Refunded by
                  </label>
                  <select id="refund-method" className={field} value={refundMethod} onChange={(e) => setRefundMethod(e.target.value)}>
                    {PAYMENT_METHODS.map((m) => (
                      <option key={m}>{m}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={lbl} htmlFor="refund-date">
                    Refund date
                  </label>
                  <input id="refund-date" type="date" max={today} className={field} value={refundDate} onChange={(e) => setRefundDate(e.target.value)} />
                </div>
                <div className="col-span-2">
                  <label className={lbl} htmlFor="refund-ref">
                    Reference <span className="font-normal text-[#5f6459]">(optional)</span>
                  </label>
                  <input id="refund-ref" className={field} value={refundReference} onChange={(e) => setRefundReference(e.target.value)} placeholder="e.g. UPI reference" />
                </div>
              </div>
            )}
            {refundStatus === "pending" && (
              <p className="mt-2 text-sm text-[#5f6459]">
                It will stay visible under Payments → Cancelled / refunds until you mark it refunded.
              </p>
            )}
          </fieldset>
        )}

        <label className="mt-4 flex min-h-11 cursor-pointer items-center gap-2.5 text-sm font-medium">
          <input
            type="checkbox"
            className="h-5 w-5 shrink-0 accent-[#3d5c40]"
            checked={includeReason}
            onChange={(e) => {
              includeTouched.current = true;
              setIncludeReason(e.target.checked);
            }}
          />
          Include the reason in the WhatsApp message
        </label>
        <p className="-mt-1 pl-8 text-xs text-[#5f6459]">
          Off by default for internal reasons. The note above is never included.
        </p>

        {error && (
          <p role="alert" className="mt-3 rounded-lg border border-[#d8a99d] bg-[#f7e9e4] px-3.5 py-3 text-sm text-[#8f3d31]">
            {error}
          </p>
        )}

        <div className="mt-5 flex gap-2">
          <button type="button" onClick={onClose} disabled={busy} className={btnLight}>
            Keep booking
          </button>
          <button
            type="button"
            onClick={submit}
            disabled={!canSubmit}
            className={`${btnDark} flex-1 !border-[#8f3d31] !bg-[#8f3d31] hover:!bg-[#7a3227]`}
          >
            {busy ? "Cancelling…" : reason ? "Cancel booking" : "Choose a reason first"}
          </button>
        </div>
      </div>
    </div>
  );
}
