"use client";

import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { Check, MessageCircle, Phone, Printer, Trash2 } from "lucide-react";
import { deleteLaundryOrder, updateLaundryOrder } from "@/app/admin/actions";
import { waLink } from "@/lib/admin-utils";
import { laundryReceiptText } from "@/lib/operations";
import { fmtDT, money } from "@/lib/time";
import type { LaundryOrder } from "@/lib/types";
import { btnDark, btnLight, EmptyState, field } from "./Bits";

type Filter = "open" | "new" | "in-progress" | "completed" | "cancelled" | "all";
const statusLabel: Record<LaundryOrder["status"], string> = {
  new: "New",
  "in-progress": "In progress",
  completed: "Completed",
  cancelled: "Cancelled",
};

function printReceipt(order: LaundryOrder) {
  const win = window.open("", "_blank", "width=520,height=720");
  if (!win) return;
  const text = laundryReceiptText(order).replace(/\*/g, "");
  const escaped = text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  win.document.write(`<!doctype html><html><head><title>${order.reference} — Raihan Rooms laundry receipt</title><style>body{font-family:Arial,sans-serif;margin:32px;color:#22251f}pre{white-space:pre-wrap;font:16px/1.55 Arial,sans-serif}</style></head><body><pre>${escaped}</pre><script>window.onload=()=>window.print()</script></body></html>`);
  win.document.close();
}

export default function LaundryManager({ initial }: { initial: LaundryOrder[] }) {
  const [rows, setRows] = useState(initial);
  const [filter, setFilter] = useState<Filter>("open");
  const [drafts, setDrafts] = useState<Record<string, { bill: string; status: LaundryOrder["status"] }>>(() =>
    Object.fromEntries(initial.map((o) => [o.id, { bill: o.billAmount == null ? "" : String(o.billAmount), status: o.status }])),
  );
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busyId, setBusyId] = useState("");
  const [, go] = useTransition();

  const counts = useMemo(() => ({
    open: rows.filter((r) => r.status === "new" || r.status === "in-progress").length,
    new: rows.filter((r) => r.status === "new").length,
    "in-progress": rows.filter((r) => r.status === "in-progress").length,
    completed: rows.filter((r) => r.status === "completed").length,
    cancelled: rows.filter((r) => r.status === "cancelled").length,
    all: rows.length,
  }), [rows]);
  const visible = rows.filter((r) =>
    filter === "all" ? true : filter === "open" ? r.status === "new" || r.status === "in-progress" : r.status === filter,
  );

  const save = (order: LaundryOrder) => {
    const draft = drafts[order.id] ?? { bill: "", status: order.status };
    const billAmount = draft.bill.trim() === "" ? null : Number(draft.bill);
    if (draft.status === "completed" && (billAmount == null || !(billAmount > 0))) {
      setError("Enter the bill amount before marking laundry completed or sending the receipt.");
      return;
    }
    setBusyId(order.id);
    go(async () => {
      const result = await updateLaundryOrder({ id: order.id, billAmount, status: draft.status });
      setBusyId("");
      if (!result.ok) return setError(result.error);
      setError("");
      setMessage(`${order.reference} saved.`);
      setRows((all) => all.map((r) => r.id === order.id ? {
        ...r,
        billAmount: billAmount == null ? null : Math.round(billAmount),
        status: draft.status,
        completedAt: draft.status === "completed" ? (r.completedAt ?? new Date().toISOString().slice(0, 16)) : null,
      } : r));
    });
  };

  const remove = (order: LaundryOrder) => {
    if (!window.confirm(`Delete laundry entry ${order.reference} for ${order.roomName}?`)) return;
    setBusyId(order.id);
    go(async () => {
      const result = await deleteLaundryOrder(order.id);
      setBusyId("");
      if (!result.ok) return setError(result.error);
      setError("");
      setMessage(`${order.reference} deleted.`);
      setRows((all) => all.filter((r) => r.id !== order.id));
    });
  };

  return (
    <div>
      <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Filter laundry entries">
        {(["open", "new", "in-progress", "completed", "cancelled", "all"] as Filter[]).map((f) => (
          <button key={f} type="button" aria-pressed={filter === f} onClick={() => setFilter(f)}
            className={`min-h-11 rounded-lg border px-3.5 text-sm font-semibold ${filter === f ? "border-[#22251f] bg-[#22251f] text-white" : "border-[#c9bfa6] bg-white hover:bg-[#faf6ea]"}`}>
            {f === "open" ? "Open" : f === "all" ? "All" : statusLabel[f]} · {counts[f]}
          </button>
        ))}
      </div>
      {error && <p role="alert" className="mb-4 rounded-lg border border-[#d8a99d] bg-[#f7e9e4] px-4 py-3 text-[#8f3d31]">{error}</p>}
      {message && <p role="status" className="mb-4 rounded-lg border border-[#b9c4b2] bg-[#eef0e6] px-4 py-3 text-[#3d5c40]">{message}</p>}

      {visible.length === 0 ? (
        <EmptyState title="No laundry entries here"
          text="Entries saved from the public /laundary link will appear here with room, guest, phone and clothes." />
      ) : (
        <ul className="ops-register">
          {visible.map((order) => {
            const draft = drafts[order.id] ?? { bill: "", status: order.status };
            const pieces = order.items.reduce((sum, i) => sum + i.quantity, 0);
            const canSend = order.billAmount != null && order.status !== "cancelled";
            return (
              <li key={order.id} className="p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-lg font-semibold">{order.roomName} · {order.guestName}</p>
                    <p className="text-sm text-[#5f6459]">
                      {order.reference} · saved {fmtDT(order.createdAt)} · {pieces} piece{pieces === 1 ? "" : "s"}
                    </p>
                    <p className="mt-1 text-sm tabular-nums text-[#5f6459]">{order.phone}</p>
                  </div>
                  <span className={`ops-status ${order.status === "completed" ? "text-[#3d5c40]" : order.status === "cancelled" ? "text-[#6b6f64]" : "text-[#7c5a12]"}`}>
                    {statusLabel[order.status]}
                  </span>
                </div>

                {!order.matched && (
                  <p className="mt-2 rounded-lg border border-[#d9c48f] bg-[#faf3df] px-3 py-2 text-sm text-[#6d5310]">
                    No current booking matched this room when the entry was saved. Check the room and guest before billing.
                  </p>
                )}

                <ul className="mt-3 divide-y divide-[#e3dbc8] border-y border-[#e3dbc8] text-[15px]">
                  {order.items.map((item, i) => (
                    <li key={i} className="flex justify-between gap-4 py-2"><span>{item.name}</span><strong className="tabular-nums">× {item.quantity}</strong></li>
                  ))}
                </ul>
                {order.note && <p className="mt-2 text-sm text-[#5f6459]">Note: {order.note}</p>}
                {order.completedAt && <p className="mt-1 text-sm text-[#5f6459]">Completed {fmtDT(order.completedAt)}</p>}

                <div className="mt-4 grid gap-3 sm:grid-cols-[180px_190px_auto] sm:items-end">
                  <label>
                    <span className="mb-1 block text-sm font-medium">Bill amount (₹)</span>
                    <input className={field} inputMode="numeric" min={1} type="number" value={draft.bill} placeholder="e.g. 450"
                      onChange={(e) => setDrafts({ ...drafts, [order.id]: { ...draft, bill: e.target.value } })} />
                  </label>
                  <label>
                    <span className="mb-1 block text-sm font-medium">Status</span>
                    <select className={field} value={draft.status}
                      onChange={(e) => setDrafts({ ...drafts, [order.id]: { ...draft, status: e.target.value as LaundryOrder["status"] } })}>
                      <option value="new">New</option>
                      <option value="in-progress">In progress</option>
                      <option value="completed">Completed</option>
                      <option value="cancelled">Cancelled</option>
                    </select>
                  </label>
                  <button type="button" disabled={busyId === order.id} onClick={() => save(order)} className={btnDark}>
                    <Check size={17} aria-hidden /> Save
                  </button>
                </div>
                {order.billAmount != null && <p className="mt-2 text-sm">Saved bill: <strong>{money(order.billAmount)}</strong></p>}

                <div className="mt-3 flex flex-wrap gap-2">
                  {canSend ? (
                    <a href={waLink(order.phone, laundryReceiptText(order))} target="_blank" rel="noopener noreferrer" className={btnDark}>
                      <MessageCircle size={17} aria-hidden /> Send receipt on WhatsApp
                    </a>
                  ) : (
                    <button type="button" disabled className={`${btnDark} opacity-45`} title="Save a bill amount first">
                      <MessageCircle size={17} aria-hidden /> Send receipt on WhatsApp
                    </button>
                  )}
                  <button type="button" disabled={!canSend} onClick={() => printReceipt(order)} className={`${btnLight} disabled:opacity-45`}>
                    <Printer size={17} aria-hidden /> Print receipt
                  </button>
                  <a href={`tel:${order.phone.replace(/[^+\d]/g, "")}`} className={btnLight}><Phone size={17} aria-hidden /> Call guest</a>
                  {order.bookingId && <Link href={`/admin/bookings/${order.bookingId}`} className={btnLight}>Open booking</Link>}
                  <button type="button" disabled={busyId === order.id} onClick={() => remove(order)} className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-[#d8a99d] bg-white px-3.5 font-semibold text-[#8f3d31] hover:bg-[#f7e9e4] disabled:opacity-50">
                    <Trash2 size={17} aria-hidden /> Delete
                  </button>
                </div>
                {!canSend && order.status !== "cancelled" && (
                  <p className="mt-2 text-sm text-[#5f6459]">Enter and save the bill amount first; then the receipt can be sent or printed.</p>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
