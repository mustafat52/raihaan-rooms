"use client";

import { useState, useTransition } from "react";
import { CheckCircle2, Plus, Shirt, Trash2 } from "lucide-react";
import { submitLaundry, type LaundryResult } from "@/app/laundary/actions";
import { fmtDT } from "@/lib/time";

type Row = { key: string; name: string; quantity: string };
const field = "min-h-[52px] w-full rounded-xl border border-[#c9bfa6] bg-white px-3.5 py-3 text-base text-[#22251f] focus:border-[#3d5c40] focus:outline-none focus:ring-2 focus:ring-[#3d5c40]/25";
const label = "mb-1.5 block text-sm font-semibold text-[#34382f]";

export default function LaundryForm({ rooms }: { rooms: { id: string; name: string }[] }) {
  const [roomId, setRoomId] = useState("");
  const [guestName, setGuestName] = useState("");
  const [phone, setPhone] = useState("");
  const [note, setNote] = useState("");
  const [website, setWebsite] = useState("");
  const [rows, setRows] = useState<Row[]>([{ key: "1", name: "", quantity: "1" }]);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState<Extract<LaundryResult, { ok: true }>["order"] | null>(null);
  const [busy, go] = useTransition();

  const reset = () => {
    setRoomId("");
    setGuestName("");
    setPhone("");
    setNote("");
    setRows([{ key: String(Date.now()), name: "", quantity: "1" }]);
    setError("");
    setSaved(null);
  };

  const submit = () => go(async () => {
    const result = await submitLaundry({
      roomId,
      guestName,
      phone,
      note,
      website,
      items: rows.map((r) => ({ name: r.name, quantity: Number(r.quantity) })),
    });
    if (!result.ok) {
      setError(result.error);
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    setError("");
    setSaved(result.order);
    window.scrollTo({ top: 0, behavior: "smooth" });
  });

  if (saved) {
    return (
      <div className="rounded-2xl border border-[#b9c4b2] bg-white p-5 shadow-[0_16px_40px_rgba(34,37,31,0.08)]">
        <CheckCircle2 size={34} className="text-[#3d5c40]" aria-hidden />
        <h2 className="mt-3 text-2xl">Laundry saved</h2>
        <p className="mt-1 text-sm text-[#5f6459]">Reference <strong className="text-[#22251f]">{saved.reference}</strong> · {fmtDT(saved.createdAt)}</p>
        <dl className="mt-4 space-y-2 border-y border-[#e3dbc8] py-4 text-[15px]">
          <div className="flex justify-between gap-4"><dt className="text-[#5f6459]">Room</dt><dd className="font-semibold">{saved.roomName}</dd></div>
          <div className="flex justify-between gap-4"><dt className="text-[#5f6459]">Guest</dt><dd className="text-right font-semibold">{saved.guestName}</dd></div>
          <div className="flex justify-between gap-4"><dt className="text-[#5f6459]">Phone</dt><dd className="font-semibold tabular-nums">{saved.phone}</dd></div>
        </dl>
        <ul className="mt-4 space-y-1.5 text-[15px]">
          {saved.items.map((item, i) => (
            <li key={i} className="flex justify-between gap-4"><span>{item.name}</span><strong>× {item.quantity}</strong></li>
          ))}
        </ul>
        {saved.note && <p className="mt-3 text-sm text-[#5f6459]">Note: {saved.note}</p>}
        <p className="mt-4 text-sm text-[#5f6459]">The owner can now see this entry. The bill receipt will be sent after the laundry is completed.</p>
        <button type="button" onClick={reset} className="mt-5 min-h-[52px] w-full rounded-xl bg-[#22251f] px-5 font-semibold text-white hover:bg-[#34382f]">
          Add another laundry entry
        </button>
      </div>
    );
  }

  return (
    <form
      className="rounded-2xl border border-[#ddd3ba] bg-white p-5 shadow-[0_16px_40px_rgba(34,37,31,0.08)]"
      onSubmit={(e) => { e.preventDefault(); submit(); }}
    >
      {error && <p role="alert" className="mb-4 rounded-xl border border-[#d8a99d] bg-[#f7e9e4] px-4 py-3 text-sm text-[#8f3d31]">{error}</p>}

      <label className="block">
        <span className={label}>Room number *</span>
        <select required className={field} value={roomId} onChange={(e) => setRoomId(e.target.value)}>
          <option value="">Choose room</option>
          {rooms.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
        </select>
      </label>

      <label className="mt-4 block">
        <span className={label}>One guest&apos;s name *</span>
        <input required className={field} value={guestName} maxLength={80} autoComplete="name" placeholder="Guest name" onChange={(e) => setGuestName(e.target.value)} />
      </label>

      <label className="mt-4 block">
        <span className={label}>Phone number *</span>
        <input required className={field} value={phone} maxLength={25} inputMode="tel" autoComplete="tel" placeholder="98765 43210" onChange={(e) => setPhone(e.target.value)} />
      </label>

      <fieldset className="mt-6">
        <legend className="flex items-center gap-2 text-base font-semibold"><Shirt size={19} aria-hidden /> Clothes taken *</legend>
        <p className="mt-1 text-sm text-[#5f6459]">Write every item and how many pieces.</p>
        <div className="mt-3 space-y-2.5">
          {rows.map((row, i) => (
            <div key={row.key} className="grid grid-cols-[1fr_84px_48px] items-end gap-2">
              <label>
                <span className="sr-only">Clothing item {i + 1}</span>
                <input required className={field} value={row.name} maxLength={60} placeholder="e.g. Shirt"
                  onChange={(e) => setRows(rows.map((r) => r.key === row.key ? { ...r, name: e.target.value } : r))} />
              </label>
              <label>
                <span className="sr-only">Quantity for item {i + 1}</span>
                <input required className={`${field} text-center tabular-nums`} value={row.quantity} min={1} max={100} inputMode="numeric" type="number"
                  onChange={(e) => setRows(rows.map((r) => r.key === row.key ? { ...r, quantity: e.target.value } : r))} />
              </label>
              <button type="button" aria-label={`Remove clothing item ${i + 1}`} disabled={rows.length === 1}
                onClick={() => setRows(rows.filter((r) => r.key !== row.key))}
                className="flex min-h-[52px] items-center justify-center rounded-xl border border-[#ddd3ba] bg-[#fffdf7] text-[#8f3d31] disabled:opacity-30">
                <Trash2 size={18} aria-hidden />
              </button>
            </div>
          ))}
        </div>
        <button type="button" disabled={rows.length >= 30}
          onClick={() => setRows([...rows, { key: String(Date.now()), name: "", quantity: "1" }])}
          className="mt-3 inline-flex min-h-12 items-center gap-2 rounded-xl border border-[#c9bfa6] bg-white px-4 font-semibold hover:bg-[#faf6ea] disabled:opacity-40">
          <Plus size={18} aria-hidden /> Add another item
        </button>
      </fieldset>

      <label className="mt-5 block">
        <span className={label}>Note <span className="font-normal text-[#5f6459]">(optional)</span></span>
        <textarea className={`${field} min-h-24`} value={note} maxLength={300} placeholder="Stain, urgent, iron only…" onChange={(e) => setNote(e.target.value)} />
      </label>

      {/* Honeypot: people never see or fill this. */}
      <label className="sr-only" aria-hidden="true">
        Website
        <input tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
      </label>

      <button type="submit" disabled={busy} className="mt-6 min-h-[56px] w-full rounded-xl bg-[#22251f] px-5 text-base font-semibold text-white hover:bg-[#34382f] disabled:opacity-50">
        {busy ? "Saving…" : "Save laundry"}
      </button>
      <p className="mt-3 text-center text-xs leading-relaxed text-[#6b6f64]">This saves the entry for the Raihan Rooms owner. No payment is taken here.</p>
    </form>
  );
}
