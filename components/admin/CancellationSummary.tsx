"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { updateCancellationRefund } from "@/app/admin/actions";
import { refundLabel } from "@/lib/cancellation";
import { fmtDate, fmtDT, money } from "@/lib/time";
import { PAYMENT_METHODS, type Booking, type BookingCancellation, type ConfirmationMessageSettings } from "@/lib/types";
import WhatsAppBookingButton from "./WhatsAppBookingButton";
import { btnDark, btnLight, field } from "./Bits";

/**
 * Cancellation record on a cancelled booking: reason, charge, refund state,
 * a way to mark the refund paid (or correct it), and Send cancellation.
 * Also used in Payments for archived cancellations with a refund still owed.
 */
export default function CancellationSummary({
  booking,
  cancellation,
  roomNames,
  received,
  settings,
  today,
  archived = false,
}: {
  booking: Booking;
  cancellation: BookingCancellation;
  roomNames: string[];
  received: number;
  settings?: ConfirmationMessageSettings;
  today: string;
  /** True when this cancellation was archived by a later re-confirmation. */
  archived?: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<"pending" | "refunded">(
    cancellation.refundStatus === "refunded" ? "refunded" : "pending",
  );
  const [method, setMethod] = useState<string>(cancellation.refundMethod ?? "UPI");
  const [date, setDate] = useState(cancellation.refundDate ?? today);
  const [reference, setReference] = useState(cancellation.refundReference ?? "");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const c = cancellation;
  const canUpdateRefund = c.refundAmount > 0;
  const lbl = "mb-1.5 block text-sm font-medium";

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    start(async () => {
      const r = await updateCancellationRefund(booking.id, {
        refundStatus: status,
        refundMethod: method,
        refundDate: date,
        refundReference: reference,
      });
      if (!r.ok) return setError(r.error);
      setOpen(false);
      router.refresh();
    });
  }

  return (
    <section aria-label="Cancellation record" className="rounded-lg border border-[#d9d1bf] bg-[#fffdf7] p-4 md:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h2 className="text-lg">Cancellation</h2>
        <span
          className={`ops-status ${c.refundStatus === "pending" ? "text-[#8f3d31]" : c.refundStatus === "refunded" ? "text-[#3d5c40]" : "text-[#5f6459]"}`}
        >
          {refundLabel(c)}
        </span>
      </div>
      {archived && (
        <p className="mt-1 text-sm text-[#5f6459]">
          This booking was cancelled once and later re-confirmed. The refund below is from that earlier cancellation.
        </p>
      )}
      <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2.5 text-sm sm:grid-cols-3">
        <div>
          <dt className="text-[#5f6459]">Cancelled on</dt>
          <dd className="font-medium">{fmtDT(c.cancelledAt)}</dd>
        </div>
        <div>
          <dt className="text-[#5f6459]">Reason</dt>
          <dd className="font-medium">{c.reason}</dd>
        </div>
        <div>
          <dt className="text-[#5f6459]">Was</dt>
          <dd className="font-medium">{c.previousStatus === "confirmed" ? "Confirmed booking" : "Request"}</dd>
        </div>
        <div>
          <dt className="text-[#5f6459]">Room total</dt>
          <dd className="font-medium tabular-nums">{c.totalSnapshot == null ? "To be confirmed" : money(c.totalSnapshot)}</dd>
        </div>
        <div>
          <dt className="text-[#5f6459]">Received</dt>
          <dd className="font-medium tabular-nums">{money(c.receivedSnapshot)}</dd>
        </div>
        <div>
          <dt className="text-[#5f6459]">Cancellation charge</dt>
          <dd className="font-medium tabular-nums">{money(c.charge)}</dd>
        </div>
        <div>
          <dt className="text-[#5f6459]">Refund</dt>
          <dd className="font-medium">{refundLabel(c)}</dd>
        </div>
        {c.refundStatus === "refunded" && (
          <div>
            <dt className="text-[#5f6459]">Refund paid</dt>
            <dd className="font-medium">
              {c.refundMethod}
              {c.refundDate ? ` · ${fmtDate(c.refundDate, "day")}` : ""}
              {c.refundReference ? ` · ${c.refundReference}` : ""}
            </dd>
          </div>
        )}
      </dl>
      {c.note && <p className="mt-3 text-sm text-[#5f6459]">Internal note: {c.note}</p>}
      {c.recordCorrection && <p className="mt-2 text-sm text-[#5f6459]">Recorded as a correction after the guest had departed.</p>}
      {c.arrivedOverride && <p className="mt-2 text-sm text-[#5f6459]">Cancelled after arrival, with admin override.</p>}

      <div className="mt-4 flex flex-wrap gap-2">
        {settings && booking.status === "cancelled" && (
          <WhatsAppBookingButton booking={booking} roomNames={roomNames} received={received} settings={settings} />
        )}
        {canUpdateRefund && (
          <button type="button" onClick={() => setOpen(!open)} className={btnLight} aria-expanded={open}>
            {open ? "Hide refund update" : c.refundStatus === "pending" ? "Mark refund paid" : "Correct refund"}
          </button>
        )}
      </div>
      {settings && booking.status === "cancelled" && !booking.phone && (
        <p className="mt-2 text-sm font-medium text-[#7c5a12]">
          No WhatsApp number on this booking, so the cancellation message cannot be sent.
        </p>
      )}

      {open && canUpdateRefund && (
        <form onSubmit={submit} className="mt-4 rounded-lg border border-[#e3dbc8] bg-[#faf6ea] p-4">
          <p className="text-base font-semibold">Refund of {money(c.refundAmount)}</p>
          <div className="mt-3 grid grid-cols-2 gap-2" role="radiogroup" aria-label="Refund state">
            {(
              [
                ["pending", "Refund pending"],
                ["refunded", "Refunded"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                role="radio"
                aria-checked={status === key}
                onClick={() => setStatus(key)}
                className={`min-h-11 rounded-lg border px-3 py-2 text-sm font-medium ${
                  status === key ? "border-[#3d5c40] bg-white font-semibold" : "border-[#c9bfa6] bg-white hover:bg-[#faf6ea]"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          {status === "refunded" && (
            <div className="mt-3 grid grid-cols-2 gap-3">
              <div>
                <label className={lbl} htmlFor={`refund-method-${booking.id}`}>
                  Refunded by
                </label>
                <select id={`refund-method-${booking.id}`} className={field} value={method} onChange={(e) => setMethod(e.target.value)}>
                  {PAYMENT_METHODS.map((m) => (
                    <option key={m}>{m}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className={lbl} htmlFor={`refund-date-${booking.id}`}>
                  Refund date
                </label>
                <input id={`refund-date-${booking.id}`} type="date" max={today} className={field} value={date} onChange={(e) => setDate(e.target.value)} />
              </div>
              <div className="col-span-2">
                <label className={lbl} htmlFor={`refund-ref-${booking.id}`}>
                  Reference <span className="font-normal text-[#5f6459]">(optional)</span>
                </label>
                <input id={`refund-ref-${booking.id}`} className={field} value={reference} onChange={(e) => setReference(e.target.value)} placeholder="e.g. UPI reference" />
              </div>
            </div>
          )}
          {error && (
            <p role="alert" className="mt-3 rounded-lg border border-[#d8a99d] bg-[#f7e9e4] px-3 py-2 text-sm text-[#8f3d31]">
              {error}
            </p>
          )}
          <div className="mt-4 flex gap-2">
            <button type="button" onClick={() => setOpen(false)} className={btnLight}>
              Close
            </button>
            <button disabled={pending} className={`${btnDark} flex-1`}>
              {pending ? "Saving…" : status === "refunded" ? "Save refund paid" : "Save as pending"}
            </button>
          </div>
          <p className="mt-2 text-xs text-[#5f6459]">After saving, Send cancellation will show the updated refund wording.</p>
        </form>
      )}
    </section>
  );
}
