"use client";

import { useState, useTransition } from "react";
import { Check, ChevronDown, Pencil, Plus, Trash2 } from "lucide-react";
import type { AdminRoom } from "@/lib/data";
import type { RateRule } from "@/lib/types";
import { deleteRule, saveRoom, saveRule, type RuleInput } from "@/app/admin/actions";
import { FATEMI_MONTHS, FESTIVALS, fatemiLabel } from "@/lib/fatemi";
import { nightPrice } from "@/lib/pricing";
import { ruleWhen } from "@/lib/rule-text";
import { addDays, money } from "@/lib/time";
import { btnDark, btnLight, field } from "./Bits";

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const ruleWhat = (r: RateRule) =>
  r.mode === "set"
    ? `${money(r.value)} per night`
    : r.value >= 0
      ? `${r.value}% higher than normal`
      : `${Math.abs(r.value)}% lower than normal`;

export default function RatesManager({ rooms, rules, today }: { rooms: AdminRoom[]; rules: RateRule[]; today: string }) {
  return (
    <div className="space-y-9">
      <BaseRates rooms={rooms} />
      <Rules rooms={rooms} rules={rules} />
      <PriceCheck rooms={rooms} rules={rules} today={today} />
    </div>
  );
}

function BaseRates({ rooms }: { rooms: AdminRoom[] }) {
  return (
    <section>
      <h2 className="text-lg">Normal price per night</h2>
      <p className="mb-3 text-sm text-[#5f6459]">Used on every day unless a special price below applies. Switch a room off to stop showing it as bookable.</p>
      <ul className="ops-register">
        {rooms.map((r) => <RoomRow key={`${r.id}-${r.baseRate}-${r.active}`} room={r} />)}
      </ul>
    </section>
  );
}

function RoomRow({ room }: { room: AdminRoom }) {
  const [v, setV] = useState(room.baseRate == null ? "" : String(room.baseRate));
  const [msg, setMsg] = useState("");
  const [busy, go] = useTransition();
  const dirty = v !== (room.baseRate == null ? "" : String(room.baseRate));
  return (
    <li className="ops-row bg-[#fffdf7] px-4 py-3">
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-0 flex-1 basis-32">
          <p className="font-medium">{room.name}</p>
          <p className="text-xs text-[#5f6459]">{room.typeLabel}</p>
        </div>
        <label className="flex items-center gap-1 text-[#5f6459]">
          ₹
          <input aria-label={`${room.name} price per night`} type="number" min={1} inputMode="numeric" value={v} placeholder="Not set"
            onChange={(e) => { setV(e.target.value); setMsg(""); }} className="min-h-11 w-28 rounded-lg border border-[#c9bfa6] px-3 py-2 text-base tabular-nums focus:border-[#3d5c40] focus:outline-none focus:ring-2 focus:ring-[#3d5c40]/25" />
        </label>
        <button disabled={busy || !dirty || v === ""} className={btnLight}
          onClick={() => go(async () => { const r = await saveRoom(room.id, { baseRate: Number(v) }); setMsg(r.ok ? "" : r.error); })}>Save</button>
        <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm">
          <input type="checkbox" className="h-5 w-5 accent-[#3f5e43]" checked={room.active} disabled={busy}
            onChange={(e) => go(async () => { await saveRoom(room.id, { active: e.target.checked }); })} />
          Open for booking
        </label>
      </div>
      {msg && <p role="alert" className="mt-2 text-sm text-[#8f3d31]">{msg}</p>}
    </li>
  );
}

const blank = (): RuleInput => ({
  name: "", kind: "weekday", weekdays: [5, 6], from: "", to: "",
  hMonthFrom: 1, hDayFrom: 1, hMonthTo: 1, hDayTo: 10, roomIds: [], mode: "percent", value: 20,
});

function Rules({ rooms, rules }: { rooms: AdminRoom[]; rules: RateRule[] }) {
  const [form, setForm] = useState<RuleInput | null>(null);
  const [error, setError] = useState("");
  const [showRooms, setShowRooms] = useState(false);
  const [busy, go] = useTransition();
  const set = (p: Partial<RuleInput>) => setForm((f) => (f ? { ...f, ...p } : f));
  const lbl = "mb-2 block text-sm font-semibold";
  const nameOf = (id: string) => rooms.find((r) => r.id === id)?.name ?? id;

  const openForm = (next: RuleInput) => {
    setForm(next);
    setShowRooms(next.roomIds.length > 0);
    setError("");
  };

  const autoName = (f: RuleInput) =>
    f.kind === "weekday"
      ? f.weekdays.length === 2 && f.weekdays.includes(5) && f.weekdays.includes(6)
        ? "Weekend price"
        : "Weekly special price"
      : f.kind === "dates"
        ? "Special date price"
        : "Festival price";

  const summary = (f: RuleInput) => {
    const when =
      f.kind === "weekday"
        ? f.weekdays.length
          ? `Every ${[...f.weekdays].sort((a, b) => a - b).map((d) => DAYS[d]).join(" and ")}`
          : "Pick at least one day"
        : f.kind === "dates"
          ? f.from
            ? f.to && f.to !== f.from
              ? `From ${f.from} to ${f.to}`
              : `On ${f.from}`
            : "Pick a date"
          : "On the selected Fatemi dates";
    const price =
      f.mode === "set"
        ? f.value > 0
          ? `rooms will cost ${money(f.value)} per night`
          : "enter the fixed price"
        : f.value > 0
          ? `rooms will cost ${f.value}% more than normal`
          : f.value < 0
            ? `rooms will cost ${Math.abs(f.value)}% less than normal`
            : "choose how much the price changes";
    const where = f.roomIds.length ? f.roomIds.map(nameOf).join(", ") : "All rooms";
    return `${when}, ${where === "All rooms" ? "all rooms" : where} — ${price}.`;
  };

  const invalid = (f: RuleInput) =>
    (f.kind === "weekday" && f.weekdays.length === 0) ||
    (f.kind === "dates" && (!f.from || !f.to)) ||
    f.value === 0 ||
    (f.mode === "set" && f.value < 0);

  return (
    <section>
      <div className="flex items-end justify-between gap-3">
        <div>
          <h2 className="text-lg">Special prices</h2>
          <p className="mb-3 text-sm text-[#5f6459]">Charge more on busy days, or less on quiet days.</p>
        </div>
        {!form && <button onClick={() => openForm(blank())} className={`${btnDark} mb-3`}><Plus size={18} aria-hidden /> Add</button>}
      </div>

      {rules.length === 0 && !form && <p className="rounded-lg border border-dashed border-[#b9ae94] bg-[#fffdf7] px-4 py-5 text-sm text-[#5f6459]">No special prices yet. Every day uses the normal price.</p>}
      <ul className="ops-register">
        {rules.map((r) => (
          <li key={r.id} className="ops-row flex items-start justify-between gap-3 bg-[#fffdf7] px-4 py-3.5">
            <div className="min-w-0">
              <p className="font-medium">{r.name}</p>
              <p className="text-sm text-[#5f6459]">{ruleWhen(r)} · {ruleWhat(r)} · {r.roomIds.length ? r.roomIds.map(nameOf).join(", ") : "All rooms"}</p>
            </div>
            <div className="flex shrink-0 gap-1">
              <button aria-label={`Edit ${r.name}`} className="grid h-11 w-11 place-items-center rounded-lg hover:bg-[#faf6ea]" onClick={() => openForm({ ...r })}><Pencil size={18} /></button>
              <button aria-label={`Delete ${r.name}`} disabled={busy} className="grid h-11 w-11 place-items-center rounded-lg text-[#8f3d31] hover:bg-[#f7e9e4]"
                onClick={() => { if (confirm(`Delete "${r.name}"?`)) go(async () => { await deleteRule(r.id); }); }}><Trash2 size={18} /></button>
            </div>
          </li>
        ))}
      </ul>

      {form && (
        <form
          className="mt-4 space-y-6 rounded-lg border border-[#d9d1bf] bg-[#fffdf7] p-4 md:p-5"
          onSubmit={(e) => {
            e.preventDefault();
            setError("");
            const payload = { ...form, name: form.name.trim() || autoName(form) };
            go(async () => { const r = await saveRule(payload); if (r.ok) setForm(null); else setError(r.error); });
          }}
        >
          <div>
            <h3 className="text-lg">{form.id ? "Edit special price" : "Add a special price"}</h3>
            <p className="mt-1 text-sm text-[#5f6459]">Answer three simple questions. We’ll do the rest.</p>
          </div>
          {error && <p role="alert" className="rounded-lg border border-[#d8a99d] bg-[#f7e9e4] px-3 py-2 text-sm text-[#8f3d31]">{error}</p>}

          <div>
            <p className={lbl}>1. When?</p>
            <div className="grid grid-cols-2 gap-2">
              {(([["weekday", "Every week"], ["dates", "Specific dates"], ["hijri", "Fatemi dates"]] as const).filter(([k]) => k !== "hijri" || form.kind === "hijri")).map(([k, t]) => (
                <button type="button" key={k} aria-pressed={form.kind === k} onClick={() => set({ kind: k })}
                  className={`min-h-12 rounded-lg border px-3 text-sm font-semibold transition ${form.kind === k ? "border-[#22251f] bg-[#22251f] text-white" : "border-[#c9bfa6] bg-white hover:bg-[#faf6ea]"}`}>{t}</button>
              ))}
            </div>

            {form.kind === "weekday" && (
              <div className="mt-3">
                <div className="flex flex-wrap gap-2" role="group" aria-label="Days">
                  {DAYS.map((d, i) => {
                    const on = form.weekdays.includes(i);
                    return <button type="button" key={d} aria-pressed={on} className={`min-h-11 min-w-14 rounded-lg border px-3 text-sm font-semibold transition ${on ? "border-[#3d5c40] bg-[#3d5c40] text-white" : "border-[#c9bfa6] bg-white hover:bg-[#faf6ea]"}`}
                      onClick={() => set({ weekdays: on ? form.weekdays.filter((x) => x !== i) : [...form.weekdays, i] })}>{d}</button>;
                  })}
                </div>
                <p className="mt-2 text-xs text-[#5f6459]">Weekend is already selected. Tap days to change them.</p>
              </div>
            )}

            {form.kind === "dates" && (
              <div className="mt-3 grid grid-cols-2 gap-3">
                <div><label className={lbl} htmlFor="r-from">From</label><input id="r-from" type="date" className={field} value={form.from} onChange={(e) => set({ from: e.target.value, to: !form.to || form.to < e.target.value ? e.target.value : form.to })} required />{form.from && <p className="mt-1 text-xs text-[#7c5a12]">{fatemiLabel(form.from)}</p>}</div>
                <div><label className={lbl} htmlFor="r-to">To</label><input id="r-to" type="date" className={field} min={form.from} value={form.to} onChange={(e) => set({ to: e.target.value })} required />{form.to && <p className="mt-1 text-xs text-[#7c5a12]">{fatemiLabel(form.to)}</p>}</div>
                <p className="col-span-2 text-xs text-[#5f6459]">For one night, keep both dates the same.</p>
              </div>
            )}

            {form.kind === "hijri" && (
              <div className="mt-3 space-y-3">
                <div>
                  <label className={lbl} htmlFor="r-fest">Festival</label>
                  <select id="r-fest" className={field} defaultValue="" onChange={(e) => {
                    const f = FESTIVALS[Number(e.target.value)];
                    if (f) set({ hMonthFrom: f.fromM, hDayFrom: f.fromD, hMonthTo: f.toM, hDayTo: f.toD, name: form.name || f.name });
                  }}>
                    <option value="" disabled>Choose a festival</option>
                    {FESTIVALS.map((f, i) => <option key={f.name} value={i}>{f.name}</option>)}
                  </select>
                </div>
                <details className="rounded-lg border border-[#d9d1bf] bg-[#faf6ea] p-3">
                  <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between text-sm font-medium">Adjust Fatemi dates <ChevronDown size={18} aria-hidden /></summary>
                  <div className="mt-3 grid grid-cols-[4.5rem_1fr] items-end gap-2">
                    <div><label className={lbl} htmlFor="h1d">From day</label><input id="h1d" type="number" min={1} max={30} className={field} value={form.hDayFrom} onChange={(e) => set({ hDayFrom: Number(e.target.value) })} /></div>
                    <div><label className={lbl} htmlFor="h1m">Month</label><select id="h1m" className={field} value={form.hMonthFrom} onChange={(e) => set({ hMonthFrom: Number(e.target.value) })}>{FATEMI_MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}</select></div>
                    <div><label className={lbl} htmlFor="h2d">To day</label><input id="h2d" type="number" min={1} max={30} className={field} value={form.hDayTo} onChange={(e) => set({ hDayTo: Number(e.target.value) })} /></div>
                    <div><label className={lbl} htmlFor="h2m">Month</label><select id="h2m" className={field} value={form.hMonthTo} onChange={(e) => set({ hMonthTo: Number(e.target.value) })}>{FATEMI_MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}</select></div>
                  </div>
                  <p className="mt-2 text-xs text-[#5f6459]">Repeats automatically every Hijri year.</p>
                </details>
              </div>
            )}
          </div>

          <div>
            <p className={lbl}>2. How much?</p>
            {form.mode === "percent" ? (
              <>
                <div className="flex flex-wrap gap-2">
                  {[10, 20, 30, -10].map((v) => (
                    <button type="button" key={v} aria-pressed={form.value === v} onClick={() => set({ value: v })}
                      className={`min-h-11 rounded-lg border px-4 text-sm font-semibold transition ${form.value === v ? "border-[#3d5c40] bg-[#3d5c40] text-white" : "border-[#c9bfa6] bg-white hover:bg-[#faf6ea]"}`}>
                      {v > 0 ? `${v}% more` : `${Math.abs(v)}% less`}
                    </button>
                  ))}
                  <label className="flex min-h-11 items-center gap-1 rounded-lg border border-[#c9bfa6] bg-white px-3 text-sm">
                    <input aria-label="Custom percent" type="number" inputMode="numeric" className="w-16 bg-transparent text-center font-semibold outline-none" value={form.value || ""} onChange={(e) => set({ value: Number(e.target.value) })} />%
                  </label>
                </div>
                <button type="button" className="mt-2 min-h-11 text-sm font-semibold text-[#3d5c40] underline underline-offset-4" onClick={() => set({ mode: "set", value: 0 })}>Use a fixed price instead</button>
              </>
            ) : (
              <>
                <label className="flex max-w-56 items-center gap-2 rounded-lg border border-[#c9bfa6] bg-white px-3 py-1 focus-within:border-[#3d5c40] focus-within:ring-2 focus-within:ring-[#3d5c40]/25">
                  <span className="text-[#5f6459]">₹</span>
                  <input aria-label="Fixed price per night" type="number" inputMode="numeric" min={1} className="min-h-11 w-full bg-transparent font-semibold outline-none" value={form.value || ""} placeholder="2,500" onChange={(e) => set({ value: Number(e.target.value) })} />
                  <span className="whitespace-nowrap text-sm text-[#5f6459]">/ night</span>
                </label>
                <button type="button" className="mt-2 min-h-11 text-sm font-semibold text-[#3d5c40] underline underline-offset-4" onClick={() => set({ mode: "percent", value: 20 })}>Use a percentage instead</button>
              </>
            )}
          </div>

          <div>
            <p className={lbl}>3. Which rooms?</p>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" aria-pressed={!showRooms} onClick={() => { setShowRooms(false); set({ roomIds: [] }); }}
                className={`flex min-h-12 items-center justify-center gap-2 rounded-lg border px-3 text-sm font-semibold transition ${!showRooms ? "border-[#22251f] bg-[#22251f] text-white" : "border-[#c9bfa6] bg-white hover:bg-[#faf6ea]"}`}>
                {!showRooms && <Check size={17} aria-hidden />} All rooms
              </button>
              <button type="button" aria-pressed={showRooms} onClick={() => setShowRooms(true)}
                className={`min-h-12 rounded-lg border px-3 text-sm font-semibold transition ${showRooms ? "border-[#22251f] bg-[#22251f] text-white" : "border-[#c9bfa6] bg-white hover:bg-[#faf6ea]"}`}>
                Choose rooms
              </button>
            </div>
            {showRooms && (
              <div className="mt-3 grid grid-cols-2 gap-2">
                {rooms.map((r) => {
                  const on = form.roomIds.includes(r.id);
                  return (
                    <button type="button" key={r.id} aria-pressed={on}
                      onClick={() => set({ roomIds: on ? form.roomIds.filter((x) => x !== r.id) : [...form.roomIds, r.id] })}
                      className={`flex min-h-12 items-center justify-between gap-2 rounded-lg border px-3 text-left text-sm font-medium transition ${on ? "border-[#3d5c40] bg-[#eef0e6] font-semibold" : "border-[#c9bfa6] bg-white hover:bg-[#faf6ea]"}`}>
                      {r.name}{on && <Check size={17} aria-hidden />}
                    </button>
                  );
                })}
              </div>
            )}
            {showRooms && form.roomIds.length === 0 && <p className="mt-2 text-xs text-[#5f6459]">No rooms chosen yet — this will apply to all rooms.</p>}
          </div>

          <div className="border-l-[3px] border-[#3d5c40] bg-[#eef0e6] px-4 py-3">
            <p className="text-xs font-bold uppercase tracking-wide text-[#3d5c40]">In simple words</p>
            <p className="mt-1 font-medium">{summary(form)}</p>
          </div>

          <details>
            <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between text-sm font-medium text-[#5f6459]">Name it (optional) <ChevronDown size={18} aria-hidden /></summary>
            <input id="r-name" aria-label="Special price name" className={`${field} mt-2`} value={form.name} onChange={(e) => set({ name: e.target.value })} placeholder={`${autoName(form)} (auto)`} />
          </details>

          <div className="flex gap-3">
            <button type="button" className={btnLight} onClick={() => setForm(null)}>Cancel</button>
            <button type="submit" disabled={busy || invalid(form)} className={`${btnDark} flex-1 disabled:cursor-not-allowed disabled:opacity-50`}>{busy ? "Saving..." : "Save special price"}</button>
          </div>
        </form>
      )}
    </section>
  );
}

function PriceCheck({ rooms, rules, today }: { rooms: AdminRoom[]; rules: RateRule[]; today: string }) {
  const [date, setDate] = useState(addDays(today, 1));
  const lbl = "mb-1.5 block text-sm font-medium";
  return (
    <section>
      <h2 className="text-lg">Check a date</h2>
      <p className="mb-3 text-sm text-[#5f6459]">See what each room costs on any night.</p>
      <label className={lbl} htmlFor="pc">Date</label>
      <input id="pc" type="date" className={`${field} max-w-60`} value={date} onChange={(e) => setDate(e.target.value)} />
      {date && (
        <ul className="ops-register mt-3">
          {rooms.map((r) => {
            const p = nightPrice(r.id, date, r.baseRate, rules);
            return (
              <li key={r.id} className="flex items-center justify-between gap-3 px-4 py-3">
                <span>{r.name}</span>
                <span className="text-right">
                  <span className="font-medium">{p.price == null ? "Not set" : money(p.price)}</span>
                  {p.rule && <span className="block text-xs text-[#7c5a12]">{p.rule.name}</span>}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
