"use client";

import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { ChevronLeft, ChevronRight, Lock, Plus, Unlock, X } from "lucide-react";
import type { AdminRoom } from "@/lib/data";
import type { Block, Booking } from "@/lib/types";
import { deleteBlock, saveBlock } from "@/app/admin/actions";
import { dayStatus } from "@/lib/availability";
import { fatemiLabel, fatemiSpan, festivalOn, toFatemi } from "@/lib/fatemi";
import { addDays, datePart, fmtDate, fmtDT, joinDT, monthDates, monthLabel, shiftMonth, weekdayOf } from "@/lib/time";
import { btnDark, btnLight, field } from "./Bits";

const DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export default function CalendarView({
  rooms,
  bookings,
  blocks,
  today,
}: {
  rooms: AdminRoom[];
  bookings: Booking[];
  blocks: Block[];
  today: string;
}) {
  const [ym, setYm] = useState(today.slice(0, 7));
  const [roomId, setRoomId] = useState<string>("all");
  const [sel, setSel] = useState<string | null>(null);
  const [locking, setLocking] = useState(false);

  const active = useMemo(() => rooms.filter((r) => r.active), [rooms]);
  const dates = useMemo(() => monthDates(ym), [ym]);
  // Room/day status for the visible month, computed once per data change
  // instead of rescanning every booking for every cell on each render.
  const statusMap = useMemo(() => {
    const map = new Map<string, ReturnType<typeof dayStatus>>();
    for (const r of rooms) {
      for (const d of dates) map.set(`${r.id}|${d}`, dayStatus(r.id, d, bookings, blocks));
    }
    return map;
  }, [rooms, bookings, blocks, dates]);
  const statusOf = (roomId: string, date: string) =>
    statusMap.get(`${roomId}|${date}`) ?? dayStatus(roomId, date, bookings, blocks);
  const lead = weekdayOf(dates[0]);
  const nameOf = (id: string) => rooms.find((r) => r.id === id)?.name ?? id;

  function cellInfo(d: string) {
    if (roomId === "all") {
      let busy = 0;
      let partial = 0;
      for (const r of active) {
        const k = statusOf(r.id, d).kind;
        if (k === "booked" || k === "blocked") busy++;
        else if (k === "partial") partial++;
      }
      const full = active.length > 0 && busy === active.length;
      const tone = full ? "bg-[#f3ddd6]" : busy > 0 ? "bg-[#f6ead0]" : partial > 0 ? "bg-[#f1ead9]" : "bg-[#fffdf7]";
      return { tone, label: busy > 0 ? `${busy}/${active.length}` : "" };
    }
    const s = statusOf(roomId, d);
    if (s.kind === "booked") return { tone: "bg-[#f3ddd6]", label: s.booking.name.split(" ")[0] };
    if (s.kind === "blocked") return { tone: "bg-[#e9e2d2]", label: "Locked" };
    if (s.kind === "partial") return { tone: "bg-[#f6ead0]", label: "Part" };
    return { tone: "bg-[#fffdf7]", label: "" };
  }

  return (
    <div>
      <div className="mb-3 flex items-center justify-between gap-2">
        <button aria-label="Previous month" onClick={() => setYm(shiftMonth(ym, -1))} className="grid h-11 w-11 place-items-center rounded-lg border border-[#c9bfa6] bg-white hover:bg-[#faf6ea]">
          <ChevronLeft size={20} />
        </button>
        <div className="text-center">
          <p className="text-xl font-semibold leading-none">{monthLabel(ym)}</p>
          <p className="mt-1 text-sm text-[#7c5a12]">{fatemiSpan(dates[0], dates[dates.length - 1])}</p>
        </div>
        <button aria-label="Next month" onClick={() => setYm(shiftMonth(ym, 1))} className="grid h-11 w-11 place-items-center rounded-lg border border-[#c9bfa6] bg-white hover:bg-[#faf6ea]">
          <ChevronRight size={20} />
        </button>
      </div>

      <div className="ops-toolbar mb-3">
        <label htmlFor="cal-room" className="sr-only">Room</label>
        <select id="cal-room" value={roomId} onChange={(e) => setRoomId(e.target.value)} className={`${field} flex-1`}>
          <option value="all">All rooms</option>
          {rooms.map((r) => (
            <option key={r.id} value={r.id}>{r.name}</option>
          ))}
        </select>
        <button onClick={() => setYm(today.slice(0, 7))} className={btnLight}>Today</button>
        <button onClick={() => { setLocking(true); setSel(null); }} className={btnLight}>
          <Lock size={16} aria-hidden /> Lock
        </button>
      </div>

      <div className="grid grid-cols-7 text-center text-xs font-semibold uppercase tracking-wide text-[#7a7e72]" aria-hidden>
        {DOW.map((d) => <div key={d} className="py-1">{d}</div>)}
      </div>
      <div className="grid grid-cols-7 overflow-hidden rounded-lg border border-[#d9d1bf] bg-[#e3dbc8] gap-px">
        {Array.from({ length: lead }).map((_, i) => <div key={`e${i}`} />)}
        {dates.map((d) => {
          const c = cellInfo(d);
          const f = toFatemi(d);
          const fest = festivalOn(d);
          return (
            <button
              key={d}
              onClick={() => { setSel(d); setLocking(false); }}
              aria-label={`${fmtDate(d, "long")}, ${fatemiLabel(d)}${c.label ? `, ${c.label}` : ""}`}
              className={`relative flex min-h-[4.5rem] flex-col items-start p-1.5 text-left ${c.tone} ${
                sel === d ? "outline outline-2 -outline-offset-2 outline-[#22251f]" : d === today ? "outline outline-2 -outline-offset-2 outline-[#3d5c40]" : ""
              }`}
            >
              <span className={`text-sm tabular-nums ${d === today ? "font-bold text-[#3d5c40] underline decoration-2 underline-offset-4" : "font-medium"}`}>{Number(d.slice(8))}</span>
              <span className={`text-[11px] leading-none text-[#7c5a12] ${d === today ? "mt-1" : ""}`}>{f.d === 1 ? fatemiLabel(d).split(" ").slice(1, 2).join("") : f.d}</span>
              {c.label && <span className="mt-auto w-full truncate text-[10px] font-medium leading-tight text-[#454a40]">{c.label}</span>}
              {fest && <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-[#8a641c]" title={fest} />}
            </button>
          );
        })}
      </div>

      <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#5f6459]" aria-label="Colour key">
        <li><span className="mr-1 inline-block h-3 w-3 rounded-sm border border-[#d9d1bf] bg-[#fffdf7] align-middle" />Free</li>
        <li><span className="mr-1 inline-block h-3 w-3 rounded-sm bg-[#f6ead0] align-middle" />Some rooms or part of the day</li>
        <li><span className="mr-1 inline-block h-3 w-3 rounded-sm bg-[#f3ddd6] align-middle" />Fully booked</li>
        <li><span className="mr-1 inline-block h-2 w-2 rounded-full bg-[#8a641c] align-middle" />Festival</li>
      </ul>

      {(sel || locking) && (
        <Sheet onClose={() => { setSel(null); setLocking(false); }}>
          {locking ? (
            <LockForm rooms={rooms} start={sel ?? today} onDone={() => setLocking(false)} />
          ) : (
            sel && <DayDetail date={sel} rooms={rooms} bookings={bookings} blocks={blocks} onLock={() => setLocking(true)} />
          )}
        </Sheet>
      )}

      <LocksList blocks={blocks} nameOf={nameOf} today={today} />
    </div>
  );
}

function Sheet({ children, onClose }: { children: React.ReactNode; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/40 md:items-center" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        className="max-h-[88vh] w-full max-w-lg overflow-y-auto rounded-t-lg border border-[#d9d1bf] bg-[#fffdf7] p-5 pb-8 md:rounded-lg"
        onClick={(e) => e.stopPropagation()}
      >
        <button onClick={onClose} aria-label="Close" className="float-right grid h-11 w-11 place-items-center rounded-lg hover:bg-[#faf6ea]">
          <X size={20} />
        </button>
        {children}
      </div>
    </div>
  );
}

function DayDetail({
  date, rooms, bookings, blocks, onLock,
}: { date: string; rooms: AdminRoom[]; bookings: Booking[]; blocks: Block[]; onLock: () => void }) {
  const fest = festivalOn(date);
  return (
    <div>
      <h2 className="text-xl leading-tight">{fmtDate(date, "long")}</h2>
      <p className="mt-1 text-sm text-[#7c5a12]">{fatemiLabel(date)}{fest && <span className="ml-2 font-semibold">{fest}</span>}</p>
      <ul className="ops-register mt-4">
        {rooms.map((r) => {
          const s = dayStatus(r.id, date, bookings, blocks);
          return (
            <li key={r.id} className="flex min-h-12 items-center justify-between gap-3 bg-[#fffdf7] px-4 py-2.5">
              <span className="font-medium">{r.name}</span>
              {s.kind === "booked" ? (
                <Link href={`/admin/bookings/${s.booking.id}`} className="text-sm font-semibold text-[#8f3d31] underline underline-offset-2">{s.booking.name}</Link>
              ) : s.kind === "blocked" ? (
                <span className="text-sm text-[#5f6459]">Locked: {s.block.reason}</span>
              ) : s.kind === "partial" ? (
                <Link href={`/admin/bookings/new?date=${date}&room=${r.id}`} className="text-sm font-semibold text-[#7c5a12] underline underline-offset-2">Part of day</Link>
              ) : (
                <Link href={`/admin/bookings/new?date=${date}&room=${r.id}`} className="text-sm font-semibold text-[#3d5c40] underline underline-offset-2">Free, book</Link>
              )}
            </li>
          );
        })}
      </ul>
      <div className="mt-5 flex gap-2">
        <Link href={`/admin/bookings/new?date=${date}`} className={`${btnDark} flex-1`}><Plus size={18} aria-hidden /> New booking</Link>
        <button onClick={onLock} className={btnLight}><Lock size={16} aria-hidden /> Lock</button>
      </div>
    </div>
  );
}

function LockForm({ rooms, start, onDone }: { rooms: AdminRoom[]; start: string; onDone: () => void }) {
  const [picked, setPicked] = useState<string[]>([]);
  const [from, setFrom] = useState(start);
  const [fromT, setFromT] = useState("00:00");
  const [to, setTo] = useState(addDays(start, 1));
  const [toT, setToT] = useState("00:00");
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [busy, go] = useTransition();
  const lbl = "mb-1.5 block text-sm font-medium";

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        setError("");
        go(async () => {
          const r = await saveBlock({ roomIds: picked, start: joinDT(from, fromT), end: joinDT(to, toT), reason });
          if (r.ok) onDone();
          else setError(r.error);
        });
      }}
      className="space-y-4"
    >
      <h2 className="text-xl">Lock a room</h2>
      <p className="text-sm text-[#5f6459]">Customers will not be able to book a locked room for these dates and times. The times start at midnight as an editable initial value only — set the exact lock window.</p>
      {error && <p role="alert" className="rounded-lg border border-[#d8a99d] bg-[#f7e9e4] px-3 py-2 text-sm text-[#8f3d31]">{error}</p>}
      <fieldset>
        <legend className={lbl}>Rooms</legend>
        <div className="grid grid-cols-2 gap-2">
          {rooms.map((r) => (
            <label key={r.id} className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border px-3 text-sm ${picked.includes(r.id) ? "border-[#3d5c40] bg-[#eef0e6] font-semibold" : "border-[#d9d1bf] bg-white"}`}>
              <input type="checkbox" className="h-5 w-5 accent-[#3d5c40]" checked={picked.includes(r.id)} onChange={() => setPicked((p) => p.includes(r.id) ? p.filter((x) => x !== r.id) : [...p, r.id])} />
              {r.name}
            </label>
          ))}
        </div>
        <button type="button" className="mt-2 text-sm underline underline-offset-2" onClick={() => setPicked(picked.length === rooms.length ? [] : rooms.map((r) => r.id))}>
          {picked.length === rooms.length ? "Clear all" : "Select all rooms"}
        </button>
      </fieldset>
      <div className="grid grid-cols-[minmax(0,1fr)_8.25rem] gap-3">
        <div><label className={lbl} htmlFor="l-from">From</label><input id="l-from" type="date" className={field} value={from} onChange={(e) => setFrom(e.target.value)} required /></div>
        <div><label className={lbl} htmlFor="l-ft">Time</label><input id="l-ft" type="time" className={field} value={fromT} onChange={(e) => setFromT(e.target.value)} required /></div>
        <div><label className={lbl} htmlFor="l-to">Until</label><input id="l-to" type="date" className={field} min={from} value={to} onChange={(e) => setTo(e.target.value)} required /></div>
        <div><label className={lbl} htmlFor="l-tt">Time</label><input id="l-tt" type="time" className={field} value={toT} onChange={(e) => setToT(e.target.value)} required /></div>
      </div>
      <div>
        <label className={lbl} htmlFor="l-why">Reason</label>
        <input id="l-why" className={field} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Family stay, repairs, booked by phone" />
      </div>
      <button type="submit" disabled={busy || picked.length === 0} className={`${btnDark} w-full`}>{busy ? "Locking..." : "Lock these dates"}</button>
    </form>
  );
}

function LocksList({ blocks, nameOf, today }: { blocks: Block[]; nameOf: (id: string) => string; today: string }) {
  const [busy, go] = useTransition();
  const list = blocks.filter((b) => datePart(b.end) >= today).sort((a, b) => a.start.localeCompare(b.start));
  return (
    <section className="mt-8">
      <h2 className="mb-2.5 text-lg">Locked dates</h2>
      {list.length === 0 ? (
        <p className="rounded-lg border border-dashed border-[#b9ae94] bg-[#fffdf7] px-4 py-5 text-sm text-[#5f6459]">No manual locks. Confirmed bookings lock rooms automatically.</p>
      ) : (
        <ul className="ops-register">
          {list.map((b) => (
            <li key={b.id} className="ops-row flex items-center justify-between gap-3 bg-[#fffdf7] px-4 py-3">
              <div className="min-w-0">
                <p className="font-medium">{b.reason}</p>
                <p className="truncate text-sm text-[#5f6459]">{b.roomIds.map(nameOf).join(", ")}</p>
                <p className="text-sm">{fmtDT(b.start)} to {fmtDT(b.end)}</p>
              </div>
              <button
                disabled={busy}
                onClick={() => { if (confirm("Unlock these dates?")) go(async () => { await deleteBlock(b.id); }); }}
                className={btnLight}
              >
                <Unlock size={16} aria-hidden /> Unlock
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
