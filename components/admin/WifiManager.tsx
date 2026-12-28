"use client";

import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { Check, MessageCircle, Phone, RotateCcw, X } from "lucide-react";
import { setWifiStatus } from "@/app/admin/actions";
import { waLink } from "@/lib/admin-utils";
import { fmtDT } from "@/lib/time";
import type { WifiRequest } from "@/lib/types";
import { btnDark, btnLight, EmptyState } from "./Bits";

type Filter = "pending" | "provided" | "cancelled" | "all";

export default function WifiManager({ initial }: { initial: WifiRequest[] }) {
  const [rows, setRows] = useState(initial);
  const [filter, setFilter] = useState<Filter>("pending");
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState("");
  const [, go] = useTransition();
  const counts = useMemo(() => ({
    pending: rows.filter((r) => r.status === "pending").length,
    provided: rows.filter((r) => r.status === "provided").length,
    cancelled: rows.filter((r) => r.status === "cancelled").length,
    all: rows.length,
  }), [rows]);
  const visible = rows.filter((r) => filter === "all" || r.status === filter);

  const change = (row: WifiRequest, status: WifiRequest["status"]) => {
    setBusyId(row.id);
    go(async () => {
      const result = await setWifiStatus(row.id, status);
      setBusyId("");
      if (!result.ok) return setError(result.error);
      setError("");
      setRows((all) => all.map((r) => r.id === row.id ? {
        ...r,
        status,
        providedAt: status === "provided" ? new Date().toISOString().slice(0, 16) : status === "pending" ? null : r.providedAt,
      } : r));
    });
  };

  return (
    <div>
      <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Filter Wi-Fi requests">
        {(["pending", "provided", "cancelled", "all"] as Filter[]).map((f) => (
          <button key={f} type="button" aria-pressed={filter === f} onClick={() => setFilter(f)}
            className={`min-h-11 rounded-lg border px-3.5 text-sm font-semibold ${filter === f ? "border-[#22251f] bg-[#22251f] text-white" : "border-[#c9bfa6] bg-white hover:bg-[#faf6ea]"}`}>
            {f === "pending" ? "Pending" : f === "provided" ? "Provided" : f === "cancelled" ? "Cancelled" : "All"} · {counts[f]}
          </button>
        ))}
      </div>
      {error && <p role="alert" className="mb-4 rounded-lg border border-[#d8a99d] bg-[#f7e9e4] px-4 py-3 text-[#8f3d31]">{error}</p>}
      {visible.length === 0 ? (
        <EmptyState title={filter === "pending" ? "No Wi-Fi requests waiting" : "Nothing here yet"}
          text="When staff raise a Wi-Fi request from a guest record, the room and all guest names and phone numbers will appear here." />
      ) : (
        <ul className="ops-register">
          {visible.map((r) => (
            <li key={r.id} className="p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-lg font-semibold">{r.roomName}</p>
                  <p className="text-sm text-[#5f6459]">Requested {fmtDT(r.requestedAt)}{r.providedAt ? ` · provided ${fmtDT(r.providedAt)}` : ""}</p>
                </div>
                <span className={`ops-status ${r.status === "provided" ? "text-[#3d5c40]" : r.status === "cancelled" ? "text-[#6b6f64]" : "text-[#7c5a12]"}`}>
                  {r.status === "provided" ? "Provided" : r.status === "cancelled" ? "Cancelled" : "Pending"}
                </span>
              </div>
              {r.guestDetailsIncomplete && (
                <p className="mt-2 rounded-lg border border-[#d9c48f] bg-[#faf3df] px-3 py-2 text-sm text-[#6d5310]">
                  Guest details were incomplete when this request was raised. The booker or recorded guests are shown below.
                </p>
              )}
              <ul className="mt-3 divide-y divide-[#e3dbc8] border-y border-[#e3dbc8]">
                {r.guests.map((g, i) => (
                  <li key={`${g.name}-${g.phone}-${i}`} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                    <div>
                      <p className="font-medium">{g.name}</p>
                      <p className="text-sm tabular-nums text-[#5f6459]">{g.phone || "Phone not recorded"}</p>
                    </div>
                    {g.phone && (
                      <div className="flex gap-2">
                        <a href={`tel:${g.phone.replace(/[^+\d]/g, "")}`} className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-[#c9bfa6] bg-white px-3 text-sm font-semibold hover:bg-[#faf6ea]">
                          <Phone size={16} aria-hidden /> Call
                        </a>
                        <a href={waLink(g.phone, `Salaam ${g.name}, this is Raihan Rooms about Wi-Fi for ${r.roomName}.`)} target="_blank" rel="noopener noreferrer"
                          className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-[#c9bfa6] bg-white px-3 text-sm font-semibold hover:bg-[#faf6ea]">
                          <MessageCircle size={16} aria-hidden /> WhatsApp
                        </a>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
              <div className="mt-3 flex flex-wrap gap-2">
                {r.status === "pending" && (
                  <>
                    <button type="button" disabled={busyId === r.id} onClick={() => change(r, "provided")} className={btnDark}>
                      <Check size={17} aria-hidden /> Mark Wi-Fi provided
                    </button>
                    <button type="button" disabled={busyId === r.id} onClick={() => change(r, "cancelled")} className={btnLight}>
                      <X size={17} aria-hidden /> Cancel request
                    </button>
                  </>
                )}
                {r.status !== "pending" && (
                  <button type="button" disabled={busyId === r.id} onClick={() => change(r, "pending")} className={btnLight}>
                    <RotateCcw size={17} aria-hidden /> Reopen
                  </button>
                )}
                <Link href={`/admin/bookings/${r.bookingId}`} className={btnLight}>Open booking</Link>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
