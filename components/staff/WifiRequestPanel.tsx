"use client";

import { useState, useTransition } from "react";
import { Check, Wifi } from "lucide-react";
import { createWifiRequest } from "@/app/staff/actions";
import { fmtDT } from "@/lib/time";
import type { WifiRequest } from "@/lib/types";

const btnDark = "inline-flex min-h-12 items-center justify-center gap-2 rounded-lg border border-[#22251f] bg-[#22251f] px-5 font-semibold text-white hover:bg-[#34382f] disabled:opacity-50";
const field = "min-h-12 w-full rounded-lg border border-[#c9bfa6] bg-white px-3 py-2.5 text-base focus:border-[#3d5c40] focus:outline-none focus:ring-2 focus:ring-[#3d5c40]/25";

export default function WifiRequestPanel({
  bookingId,
  rooms,
  initial,
  current,
}: {
  bookingId: string;
  rooms: { id: string; name: string }[];
  initial: WifiRequest[];
  current: boolean;
}) {
  const [requests, setRequests] = useState(initial);
  const [roomId, setRoomId] = useState(rooms[0]?.id ?? "");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, go] = useTransition();
  const selectedPending = requests.find((r) => r.roomId === roomId && r.status === "pending");
  const latest = [...requests].sort((a, b) => b.requestedAt.localeCompare(a.requestedAt))[0];

  const submit = () => go(async () => {
    const result = await createWifiRequest(bookingId, roomId);
    if (!result.ok) {
      setError(result.error);
      setMessage("");
      return;
    }
    setError("");
    setRequests((rows) => [result.request, ...rows.filter((r) => r.id !== result.request.id)]);
    setMessage(result.duplicate
      ? `Wi-Fi was already requested for ${result.request.roomName}. The owner can see it in the Wi-Fi tab.`
      : `Wi-Fi requested for ${result.request.roomName}. The owner can see the guest names and phone numbers.`);
  });

  return (
    <section aria-labelledby="wifi-request" className="mt-7 rounded-lg border border-[#d9d1bf] bg-[#fffdf7] p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 id="wifi-request" className="flex items-center gap-2 text-lg"><Wifi size={20} aria-hidden /> Wi-Fi request</h2>
          <p className="mt-1 text-sm text-[#5f6459]">When guests ask for Wi-Fi, raise the request here. The owner sees the room and every recorded guest name and phone number.</p>
        </div>
        {latest && (
          <span className={`ops-status shrink-0 ${latest.status === "provided" ? "text-[#3d5c40]" : latest.status === "cancelled" ? "text-[#6b6f64]" : "text-[#7c5a12]"}`}>
            {latest.status === "provided" ? "Provided" : latest.status === "cancelled" ? "Cancelled" : "Pending"}
          </span>
        )}
      </div>

      {requests.length > 0 && (
        <ul className="mt-3 divide-y divide-[#e3dbc8] border-y border-[#e3dbc8] text-sm">
          {requests.map((r) => (
            <li key={r.id} className="flex flex-wrap justify-between gap-2 py-2.5">
              <span><strong>{r.roomName}</strong> · requested {fmtDT(r.requestedAt)}</span>
              <span className={r.status === "provided" ? "font-semibold text-[#3d5c40]" : r.status === "cancelled" ? "text-[#6b6f64]" : "font-semibold text-[#7c5a12]"}>
                {r.status === "provided" ? "Wi-Fi provided" : r.status === "cancelled" ? "Cancelled" : "Waiting for owner"}
              </span>
            </li>
          ))}
        </ul>
      )}

      {error && <p role="alert" className="mt-3 rounded-lg border border-[#d8a99d] bg-[#f7e9e4] px-3 py-2.5 text-sm text-[#8f3d31]">{error}</p>}
      {message && <p role="status" className="mt-3 flex gap-2 rounded-lg border border-[#b9c4b2] bg-[#eef0e6] px-3 py-2.5 text-sm text-[#3d5c40]"><Check size={17} className="mt-0.5 shrink-0" aria-hidden />{message}</p>}

      {!current ? (
        <p className="mt-3 text-sm text-[#5f6459]">Wi-Fi can be requested once the guests are in house.</p>
      ) : selectedPending ? (
        <p className="mt-3 text-sm text-[#5f6459]">A request for {selectedPending.roomName} is already pending, so another one is not needed.</p>
      ) : (
        <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_auto]">
          {rooms.length > 1 ? (
            <label>
              <span className="sr-only">Room needing Wi-Fi</span>
              <select className={field} value={roomId} onChange={(e) => setRoomId(e.target.value)}>
                {rooms.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
              </select>
            </label>
          ) : (
            <p className="flex min-h-12 items-center rounded-lg border border-[#e3dbc8] bg-[#faf6ea] px-3 font-medium">{rooms[0]?.name}</p>
          )}
          <button type="button" disabled={busy || !roomId} onClick={submit} className={btnDark}>
            <Wifi size={18} aria-hidden /> Request Wi-Fi
          </button>
        </div>
      )}
    </section>
  );
}
