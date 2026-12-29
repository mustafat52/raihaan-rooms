"use client";

import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { CalendarPlus, ChevronLeft, ChevronRight, Lock, MapPin, Pencil, Plus, Trash2, Unlock, X } from "lucide-react";
import type { AdminRoom } from "@/lib/data";
import type { Block, Booking, CalendarEvent } from "@/lib/types";
import { deleteBlock, deleteCalendarEvent, saveBlock, saveCalendarEvent } from "@/app/admin/actions";
import { dayStatus } from "@/lib/availability";
import { calendarEventsOn, sortCalendarEvents, validateCalendarEvent } from "@/lib/calendar-events";
import { fatemiLabel, fatemiSpan, toFatemi } from "@/lib/fatemi";
import { fatemiOccasionsOn, type FatemiOccasion } from "@/lib/fatemi-occasions";
import { addDays, datePart, fmtDate, fmtDT, joinDT, monthDates, monthLabel, shiftMonth, weekdayOf } from "@/lib/time";
import { btnDark, btnLight, field } from "./Bits";

const DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

type SheetState =
  | { kind: "day"; date: string }
  | { kind: "lock"; start: string }
  | { kind: "event"; startDate: string; event?: CalendarEvent };

export default function CalendarView({
  rooms,
  bookings,
  blocks,
  events,
  today,
}: {
  rooms: AdminRoom[];
  bookings: Booking[];
  blocks: Block[];
  events: CalendarEvent[];
  today: string;
}) {
  const [ym, setYm] = useState(today.slice(0, 7));
  const [roomId, setRoomId] = useState<string>("all");
  const [sel, setSel] = useState<string | null>(null);
  const [sheet, setSheet] = useState<SheetState | null>(null);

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

  const occasionsByDate = useMemo(
    () => new Map(dates.map((d) => [d, fatemiOccasionsOn(d)])),
    [dates],
  );
  const monthOccasions = useMemo(
    () => dates.flatMap((date) => (occasionsByDate.get(date) ?? []).map((occasion) => ({ date, occasion }))),
    [dates, occasionsByDate],
  );
  const eventsByDate = useMemo(
    () => new Map(dates.map((d) => [d, calendarEventsOn(events, d)])),
    [dates, events],
  );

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

  const openDay = (date: string) => {
    setSel(date);
    setSheet({ kind: "day", date });
  };
  const openEvent = (startDate: string, event?: CalendarEvent) => {
    setSel(startDate);
    setSheet({ kind: "event", startDate, event });
  };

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
        <select id="cal-room" value={roomId} onChange={(e) => setRoomId(e.target.value)} className={`${field} min-w-36 flex-1`}>
          <option value="all">All rooms</option>
          {rooms.map((r) => (
            <option key={r.id} value={r.id}>{r.name}</option>
          ))}
        </select>
        <button onClick={() => setYm(today.slice(0, 7))} className={btnLight}>Today</button>
        <button onClick={() => openEvent(sel ?? today)} className={btnLight}>
          <CalendarPlus size={16} aria-hidden /> Event
        </button>
        <button onClick={() => { setSheet({ kind: "lock", start: sel ?? today }); }} className={btnLight}>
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
          const occasions = occasionsByDate.get(d) ?? [];
          const dayEvents = eventsByDate.get(d) ?? [];
          const markerText = [
            occasions.length ? `${occasions.length} Fatemi occasion${occasions.length === 1 ? "" : "s"}: ${occasions.map((o) => o.name).join("; ")}` : "",
            dayEvents.length ? `${dayEvents.length} custom event${dayEvents.length === 1 ? "" : "s"}: ${dayEvents.map((e) => e.title).join("; ")}` : "",
          ].filter(Boolean).join(". ");
          return (
            <button
              key={d}
              onClick={() => openDay(d)}
              aria-label={`${fmtDate(d, "long")}, ${fatemiLabel(d)}${c.label ? `, ${c.label}` : ""}${markerText ? `. ${markerText}` : ""}`}
              className={`relative flex min-h-[4.75rem] flex-col items-start p-1.5 text-left ${c.tone} ${
                sel === d ? "outline outline-2 -outline-offset-2 outline-[#22251f]" : d === today ? "outline outline-2 -outline-offset-2 outline-[#3d5c40]" : ""
              }`}
            >
              <span className={`pr-7 text-sm tabular-nums ${d === today ? "font-bold text-[#3d5c40] underline decoration-2 underline-offset-4" : "font-medium"}`}>{Number(d.slice(8))}</span>
              <span className={`max-w-full truncate text-[11px] leading-tight text-[#7c5a12] ${d === today ? "mt-1" : ""}`}>{f.d === 1 ? fatemiLabel(d).split(" ").slice(1, 2).join("") : f.d}</span>
              {(occasions.length > 0 || dayEvents.length > 0) && (
                <span className="absolute right-1 top-1 flex max-w-[2.6rem] flex-wrap justify-end gap-0.5" aria-hidden>
                  {occasions.length > 0 && (
                    <span className="rounded-full bg-[#8a641c] px-1 py-px text-[10px] font-bold leading-tight text-white" title={occasions.map((o) => o.name).join("; ")}>
                      ◆{occasions.length > 1 ? occasions.length : ""}
                    </span>
                  )}
                  {dayEvents.length > 0 && (
                    <span className="rounded-sm bg-[#315c73] px-1 py-px text-[10px] font-bold leading-tight text-white" title={dayEvents.map((e) => e.title).join("; ")}>
                      ●{dayEvents.length > 1 ? dayEvents.length : ""}
                    </span>
                  )}
                </span>
              )}
              {c.label && <span className="mt-auto w-full truncate text-[10px] font-medium leading-tight text-[#454a40]">{c.label}</span>}
            </button>
          );
        })}
      </div>

      <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#5f6459]" aria-label="Colour key">
        <li><span className="mr-1 inline-block h-3 w-3 rounded-sm border border-[#d9d1bf] bg-[#fffdf7] align-middle" />Free</li>
        <li><span className="mr-1 inline-block h-3 w-3 rounded-sm bg-[#f6ead0] align-middle" />Some rooms or part of the day</li>
        <li><span className="mr-1 inline-block h-3 w-3 rounded-sm bg-[#f3ddd6] align-middle" />Fully booked</li>
        <li><span className="mr-1 inline-block rounded-full bg-[#8a641c] px-1 text-[10px] font-bold leading-tight text-white align-middle">◆</span>Fatemi occasion</li>
        <li><span className="mr-1 inline-block rounded-sm bg-[#315c73] px-1 text-[10px] font-bold leading-tight text-white align-middle">●</span>Your event</li>
      </ul>
      <p className="mt-2 text-xs text-[#7a7e72]">Occasions and your events are for information only. They do not block rooms or change prices.</p>

      {sheet && (
        <Sheet onClose={() => setSheet(null)}>
          {sheet.kind === "lock" ? (
            <LockForm rooms={rooms} start={sheet.start} onDone={() => setSheet(null)} />
          ) : sheet.kind === "event" ? (
            <EventForm
              key={sheet.event?.id ?? `new-${sheet.startDate}`}
              event={sheet.event}
              startDate={sheet.startDate}
              onDone={() => setSheet(null)}
            />
          ) : (
            <DayDetail
              date={sheet.date}
              rooms={rooms}
              bookings={bookings}
              blocks={blocks}
              occasions={occasionsByDate.get(sheet.date) ?? fatemiOccasionsOn(sheet.date)}
              events={calendarEventsOn(events, sheet.date)}
              onLock={() => setSheet({ kind: "lock", start: sheet.date })}
              onAddEvent={() => openEvent(sheet.date)}
              onEditEvent={(event) => openEvent(sheet.date, event)}
            />
          )}
        </Sheet>
      )}

      <MonthOccasions month={ym} items={monthOccasions} onOpen={openDay} />
      <CustomEventsList events={events} today={today} onAdd={() => openEvent(sel ?? today)} onEdit={(event) => openEvent(event.startDate, event)} />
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

function OccasionRows({ occasions }: { occasions: FatemiOccasion[] }) {
  if (!occasions.length) return <p className="text-sm text-[#5f6459]">No Fatemi occasion on this day.</p>;
  return (
    <ul className="divide-y divide-[#e3dbc8]">
      {occasions.map((occasion, i) => (
        <li key={`${occasion.name}-${i}`} className="py-2.5">
          <p className="font-medium leading-snug text-[#22251f]"><span className="mr-1.5 text-[#8a641c]" aria-hidden>◆</span>{occasion.name}</p>
          {occasion.location && (
            <p className="mt-0.5 flex items-center gap-1 text-sm text-[#5f6459]">
              <MapPin size={14} aria-hidden /> {occasion.location}
            </p>
          )}
        </li>
      ))}
    </ul>
  );
}

function eventRange(event: CalendarEvent) {
  return event.startDate === event.endDate
    ? fmtDate(event.startDate, "day")
    : `${fmtDate(event.startDate, "day")} to ${fmtDate(event.endDate, "day")}`;
}

function DayDetail({
  date, rooms, bookings, blocks, occasions, events, onLock, onAddEvent, onEditEvent,
}: {
  date: string;
  rooms: AdminRoom[];
  bookings: Booking[];
  blocks: Block[];
  occasions: FatemiOccasion[];
  events: CalendarEvent[];
  onLock: () => void;
  onAddEvent: () => void;
  onEditEvent: (event: CalendarEvent) => void;
}) {
  return (
    <div>
      <h2 className="pr-10 text-xl leading-tight">{fmtDate(date, "long")}</h2>
      <p className="mt-1 text-sm text-[#7c5a12]">{fatemiLabel(date)}</p>

      <section className="mt-5" aria-labelledby="day-occasions">
        <h3 id="day-occasions" className="text-base font-semibold">Fatemi occasions</h3>
        <OccasionRows occasions={occasions} />
      </section>

      <section className="mt-5" aria-labelledby="day-events">
        <div className="flex items-center justify-between gap-3">
          <h3 id="day-events" className="text-base font-semibold">Your events</h3>
          <button type="button" onClick={onAddEvent} className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-[#315c73] underline-offset-4 hover:underline">
            <Plus size={16} aria-hidden /> Add event
          </button>
        </div>
        {events.length === 0 ? (
          <p className="text-sm text-[#5f6459]">No custom event on this day.</p>
        ) : (
          <ul className="divide-y divide-[#e3dbc8]">
            {events.map((event) => (
              <li key={event.id} className="flex items-start justify-between gap-3 py-2.5">
                <div className="min-w-0">
                  <p className="font-medium leading-snug"><span className="mr-1.5 text-[#315c73]" aria-hidden>●</span>{event.title}</p>
                  <p className="mt-0.5 text-sm text-[#5f6459]">{eventRange(event)}{event.location ? ` · ${event.location}` : ""}</p>
                  {event.note && <p className="mt-1 whitespace-pre-wrap text-sm text-[#454a40]">{event.note}</p>}
                </div>
                <button type="button" onClick={() => onEditEvent(event)} className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-lg px-2 text-sm font-semibold text-[#315c73] hover:bg-[#eef3f6]">
                  <Pencil size={15} aria-hidden /> Edit
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-5" aria-labelledby="day-rooms">
        <h3 id="day-rooms" className="mb-2 text-base font-semibold">Rooms</h3>
        <ul className="ops-register">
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
      </section>
      <div className="mt-5 flex flex-wrap gap-2">
        <Link href={`/admin/bookings/new?date=${date}`} className={`${btnDark} flex-1`}><Plus size={18} aria-hidden /> New booking</Link>
        <button onClick={onAddEvent} className={btnLight}><CalendarPlus size={16} aria-hidden /> Event</button>
        <button onClick={onLock} className={btnLight}><Lock size={16} aria-hidden /> Lock</button>
      </div>
    </div>
  );
}

function MonthOccasions({
  month,
  items,
  onOpen,
}: {
  month: string;
  items: { date: string; occasion: FatemiOccasion }[];
  onOpen: (date: string) => void;
}) {
  return (
    <section className="mt-8" aria-labelledby="month-occasions">
      <div className="mb-2.5 flex items-baseline justify-between gap-3">
        <h2 id="month-occasions" className="text-lg">Fatemi occasions in {monthLabel(month)}</h2>
        <span className="shrink-0 text-sm font-semibold tabular-nums text-[#7a7e72]">{items.length}</span>
      </div>
      {items.length === 0 ? (
        <p className="rounded-lg border border-dashed border-[#b9ae94] bg-[#fffdf7] px-4 py-5 text-sm text-[#5f6459]">No built-in Fatemi occasions fall in this month.</p>
      ) : (
        <ul className="ops-register">
          {items.map(({ date, occasion }, i) => (
            <li key={`${date}-${occasion.name}-${i}`}>
              <button type="button" onClick={() => onOpen(date)} className="ops-row grid w-full grid-cols-[4.7rem_minmax(0,1fr)] gap-x-3 bg-[#fffdf7] px-4 py-3 text-left">
                <span>
                  <span className="block text-sm font-semibold tabular-nums">{fmtDate(date, "day")}</span>
                  <span className="mt-0.5 block text-xs text-[#7c5a12]">{fatemiLabel(date).replace(/ \d{4}$/, "")}</span>
                </span>
                <span className="min-w-0">
                  <span className="block font-medium leading-snug"><span className="mr-1.5 text-[#8a641c]" aria-hidden>◆</span>{occasion.name}</span>
                  {occasion.location && <span className="mt-0.5 block text-sm text-[#5f6459]">{occasion.location}</span>}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function CustomEventsList({
  events,
  today,
  onAdd,
  onEdit,
}: {
  events: CalendarEvent[];
  today: string;
  onAdd: () => void;
  onEdit: (event: CalendarEvent) => void;
}) {
  const [showPast, setShowPast] = useState(false);
  const [busy, go] = useTransition();
  const [error, setError] = useState("");
  const sorted = sortCalendarEvents(events, today);
  const current = sorted.filter((event) => event.endDate >= today);
  const past = sorted.filter((event) => event.endDate < today);
  const shown = showPast ? [...current, ...past] : current;

  const remove = (event: CalendarEvent) => {
    if (!confirm(`Delete “${event.title}”?`)) return;
    setError("");
    go(async () => {
      const result = await deleteCalendarEvent(event.id);
      if (!result.ok) setError(result.error);
    });
  };

  return (
    <section className="mt-8" aria-labelledby="custom-events">
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-3">
        <h2 id="custom-events" className="text-lg">Your events</h2>
        <button type="button" onClick={onAdd} className={btnLight}><CalendarPlus size={16} aria-hidden /> Add event</button>
      </div>
      {error && <p role="alert" className="mb-3 rounded-lg border border-[#d8a99d] bg-[#f7e9e4] px-3 py-2 text-sm text-[#8f3d31]">{error}</p>}
      {shown.length === 0 ? (
        <div className="rounded-lg border border-dashed border-[#b9ae94] bg-[#fffdf7] px-4 py-5">
          <p className="font-medium">No custom events yet.</p>
          <p className="mt-1 text-sm text-[#5f6459]">Add a single-day or multi-day event for anything you want marked on the calendar. It will not block rooms.</p>
        </div>
      ) : (
        <ul className="ops-register">
          {shown.map((event) => {
            const isPast = event.endDate < today;
            const isCurrent = event.startDate <= today && today <= event.endDate;
            return (
              <li key={event.id} className="ops-row flex items-start justify-between gap-3 bg-[#fffdf7] px-4 py-3">
                <div className="min-w-0">
                  <p className="font-medium leading-snug">
                    <span className="mr-1.5 text-[#315c73]" aria-hidden>●</span>{event.title}
                    {isCurrent && <span className="ml-2 text-xs font-bold uppercase tracking-wide text-[#315c73]">Now</span>}
                    {isPast && <span className="ml-2 text-xs font-semibold uppercase tracking-wide text-[#7a7e72]">Past</span>}
                  </p>
                  <p className="mt-0.5 text-sm text-[#5f6459]">
                    {eventRange(event)} · {event.startDate === event.endDate ? "Single day" : "Multi-day"}
                    {event.location ? ` · ${event.location}` : ""}
                  </p>
                  {event.note && <p className="mt-1 whitespace-pre-wrap text-sm text-[#454a40]">{event.note}</p>}
                </div>
                <div className="flex shrink-0 gap-1">
                  <button type="button" onClick={() => onEdit(event)} className="inline-flex min-h-11 items-center gap-1 rounded-lg px-2 text-sm font-semibold text-[#315c73] hover:bg-[#eef3f6]">
                    <Pencil size={15} aria-hidden /> Edit
                  </button>
                  <button type="button" disabled={busy} onClick={() => remove(event)} aria-label={`Delete ${event.title}`} className="grid h-11 w-11 place-items-center rounded-lg text-[#8f3d31] hover:bg-[#f7e9e4] disabled:opacity-50">
                    <Trash2 size={17} aria-hidden />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {past.length > 0 && (
        <button type="button" onClick={() => setShowPast((v) => !v)} className="mt-2 min-h-11 text-sm font-semibold text-[#315c73] underline underline-offset-4">
          {showPast ? "Hide past events" : `Show ${past.length} past event${past.length === 1 ? "" : "s"}`}
        </button>
      )}
    </section>
  );
}

function EventForm({
  event,
  startDate,
  onDone,
}: {
  event?: CalendarEvent;
  startDate: string;
  onDone: () => void;
}) {
  const [title, setTitle] = useState(event?.title ?? "");
  const [multiDay, setMultiDay] = useState(Boolean(event && event.endDate > event.startDate));
  const [from, setFrom] = useState(event?.startDate ?? startDate);
  const [to, setTo] = useState(event?.endDate ?? startDate);
  const [location, setLocation] = useState(event?.location ?? "");
  const [note, setNote] = useState(event?.note ?? "");
  const [error, setError] = useState("");
  const [busy, go] = useTransition();
  const lbl = "mb-1.5 block text-sm font-medium";

  const chooseKind = (multi: boolean) => {
    setMultiDay(multi);
    if (!multi) setTo(from);
    else if (to <= from) setTo(addDays(from, 1));
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const input = {
          id: event?.id,
          title,
          startDate: from,
          endDate: multiDay ? to : from,
          location,
          note,
        };
        const checked = validateCalendarEvent(input);
        if (!checked.ok) {
          setError(checked.error);
          return;
        }
        setError("");
        go(async () => {
          const result = await saveCalendarEvent(input);
          if (result.ok) onDone();
          else setError(result.error);
        });
      }}
      className="space-y-4"
    >
      <div className="pr-10">
        <h2 className="text-xl">{event ? "Edit event" : "Add event"}</h2>
        <p className="mt-1 text-sm text-[#5f6459]">For information only — this does not block rooms or change prices.</p>
      </div>
      {error && <p role="alert" className="rounded-lg border border-[#d8a99d] bg-[#f7e9e4] px-3 py-2 text-sm text-[#8f3d31]">{error}</p>}

      <div>
        <label className={lbl} htmlFor="event-title">Title</label>
        <input id="event-title" className={field} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={100} placeholder="Family visit, maintenance, local programme" required autoFocus />
      </div>

      <fieldset>
        <legend className={lbl}>How long?</legend>
        <div className="grid grid-cols-2 overflow-hidden rounded-lg border border-[#c9bfa6] bg-white" role="group" aria-label="Event length">
          <button
            type="button"
            aria-pressed={!multiDay}
            onClick={() => chooseKind(false)}
            className={`min-h-11 px-3 text-sm font-semibold ${!multiDay ? "bg-[#315c73] text-white" : "text-[#454a40] hover:bg-[#faf6ea]"}`}
          >
            Single day
          </button>
          <button
            type="button"
            aria-pressed={multiDay}
            onClick={() => chooseKind(true)}
            className={`min-h-11 border-l border-[#c9bfa6] px-3 text-sm font-semibold ${multiDay ? "bg-[#315c73] text-white" : "text-[#454a40] hover:bg-[#faf6ea]"}`}
          >
            Multiple days
          </button>
        </div>
      </fieldset>

      <div className={`grid gap-3 ${multiDay ? "sm:grid-cols-2" : ""}`}>
        <div>
          <label className={lbl} htmlFor="event-from">{multiDay ? "Start date" : "Date"}</label>
          <input
            id="event-from"
            type="date"
            className={field}
            value={from}
            onChange={(e) => {
              setFrom(e.target.value);
              if (!multiDay) setTo(e.target.value);
              else if (to < e.target.value) setTo(e.target.value);
            }}
            required
          />
          {from && <p className="mt-1 text-xs text-[#7c5a12]">{fatemiLabel(from)}</p>}
        </div>
        {multiDay && (
          <div>
            <label className={lbl} htmlFor="event-to">End date</label>
            <input id="event-to" type="date" className={field} min={from} value={to} onChange={(e) => setTo(e.target.value)} required />
            {to && <p className="mt-1 text-xs text-[#7c5a12]">{fatemiLabel(to)} · included</p>}
          </div>
        )}
      </div>

      <div>
        <label className={lbl} htmlFor="event-location">Location <span className="font-normal text-[#7a7e72]">(optional)</span></label>
        <input id="event-location" className={field} value={location} onChange={(e) => setLocation(e.target.value)} maxLength={100} placeholder="Surat, property, hall name" />
      </div>
      <div>
        <label className={lbl} htmlFor="event-note">Note <span className="font-normal text-[#7a7e72]">(optional)</span></label>
        <textarea id="event-note" className={field} rows={3} value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} placeholder="Anything to remember about this event" />
      </div>
      <button type="submit" disabled={busy} className={`${btnDark} w-full`}>
        {busy ? "Saving..." : event ? "Save event" : "Add event"}
      </button>
    </form>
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
