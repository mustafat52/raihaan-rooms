"use client";

import { useState, useTransition } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import type { AdminRoom } from "@/lib/data";
import type { RateRule } from "@/lib/types";
import { deleteRule, saveDayUsePercent, saveRoom, saveRule, type RuleInput } from "@/app/admin/actions";
import { FATEMI_MONTHS, FESTIVALS, fatemiLabel } from "@/lib/fatemi";
import { nightPrice } from "@/lib/pricing";
import { ruleWhen } from "@/lib/rule-text";
import { addDays, money } from "@/lib/time";
import { btnDark, btnLight, field } from "./Bits";

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const ruleWhat = (r: RateRule) => (r.mode === "set" ? `${money(r.value)} per night` : `${r.value >= 0 ? "+" : ""}${r.value}% on the base price`);

export default function RatesManager({ rooms, rules, today, dayPct }: { rooms: AdminRoom[]; rules: RateRule[]; today: string; dayPct: number }) {
  return (
    <div className="space-y-10">
      <BaseRates rooms={rooms} />
      <Rules rooms={rooms} rules={rules} />
      <DayUse pct={dayPct} />
      <PriceCheck rooms={rooms} rules={rules} today={today} />
    </div>
  );
}

function BaseRates({ rooms }: { rooms: AdminRoom[] }) {
  return (
    <section>
      <h2 className="text-3xl">Normal price per night</h2>
      <p className="mb-3 text-sm text-slate">Used on every day unless a special price below applies. Switch a room off to stop showing it as bookable.</p>
      <ul className="space-y-2">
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
    <li className="rounded-2xl border border-line bg-white p-3">
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-0 flex-1 basis-32">
          <p className="font-medium">{room.name}</p>
          <p className="text-xs text-slate">{room.typeLabel}</p>
        </div>
        <label className="flex items-center gap-1 text-slate">
          ₹
          <input aria-label={`${room.name} price per night`} type="number" min={1} inputMode="numeric" value={v} placeholder="Not set"
            onChange={(e) => { setV(e.target.value); setMsg(""); }} className="w-28 rounded-xl border border-line px-3 py-2 text-base text-ink" />
        </label>
        <button disabled={busy || !dirty || v === ""} className={btnLight}
          onClick={() => go(async () => { const r = await saveRoom(room.id, { baseRate: Number(v) }); setMsg(r.ok ? "" : r.error); })}>Save</button>
        <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm">
          <input type="checkbox" className="h-5 w-5 accent-[#3f5e43]" checked={room.active} disabled={busy}
            onChange={(e) => go(async () => { await saveRoom(room.id, { active: e.target.checked }); })} />
          Open for booking
        </label>
      </div>
      {msg && <p role="alert" className="mt-2 text-sm text-rust">{msg}</p>}
    </li>
  );
}

function DayUse({ pct }: { pct: number }) {
  const [v, setV] = useState(String(pct));
  const [msg, setMsg] = useState("");
  const [busy, go] = useTransition();
  const dirty = v !== String(pct);
  return (
    <section>
      <h2 className="text-3xl">Day use price</h2>
      <p className="mb-3 text-sm text-slate">
        When a room is free for some hours between two guests (for example 7 am to 7 pm), guests can ask for it for 3 to 12 hours on one date. They pay this share of that day&apos;s night price.
      </p>
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-white p-3">
        <label className="flex items-center gap-2">
          <input aria-label="Day use percentage of the night price" type="number" min={10} max={100} inputMode="numeric" value={v}
            onChange={(e) => { setV(e.target.value); setMsg(""); }} className="w-24 rounded-xl border border-line px-3 py-2 text-base text-ink" />
          <span className="text-slate">% of the night price</span>
        </label>
        <button disabled={busy || !dirty} className={btnLight}
          onClick={() => go(async () => { const r = await saveDayUsePercent(Number(v)); setMsg(r.ok ? "Saved." : r.error); })}>Save</button>
        {msg && <p role="status" className={`text-sm ${msg === "Saved." ? "text-palm" : "text-rust"}`}>{msg}</p>}
      </div>
    </section>
  );
}

const blank = (): RuleInput => ({
  name: "", kind: "weekday", weekdays: [5, 6], from: "", to: "",
  hMonthFrom: 1, hDayFrom: 1, hMonthTo: 1, hDayTo: 10, roomIds: [], mode: "percent", value: 20,
});

function Rules({ rooms, rules }: { rooms: AdminRoom[]; rules: RateRule[] }) {
  const [form, setForm] = useState<RuleInput | null>(null);
  const [error, setError] = useState("");
  const [busy, go] = useTransition();
  const set = (p: Partial<RuleInput>) => setForm((f) => (f ? { ...f, ...p } : f));
  const lbl = "mb-1.5 block text-sm font-medium";
  const nameOf = (id: string) => rooms.find((r) => r.id === id)?.name ?? id;

  return (
    <section>
      <div className="flex items-end justify-between gap-3">
        <div>
          <h2 className="text-3xl">Special prices</h2>
          <p className="mb-3 text-sm text-slate">Weekends, festivals, particular dates. Festival and date prices win over weekend prices.</p>
        </div>
        {!form && <button onClick={() => { setForm(blank()); setError(""); }} className={`${btnDark} mb-3`}><Plus size={18} aria-hidden /> Add</button>}
      </div>

      {rules.length === 0 && !form && <p className="rounded-3xl border border-dashed border-line p-6 text-center text-slate">No special prices yet. Every day uses the normal price.</p>}
      <ul className="space-y-2">
        {rules.map((r) => (
          <li key={r.id} className="flex items-start justify-between gap-3 rounded-2xl border border-line bg-white p-4">
            <div className="min-w-0">
              <p className="font-medium">{r.name}</p>
              <p className="text-sm">{ruleWhat(r)}</p>
              <p className="text-sm text-slate">{ruleWhen(r)}</p>
              <p className="text-xs text-slate">{r.roomIds.length ? r.roomIds.map(nameOf).join(", ") : "All rooms"}</p>
            </div>
            <div className="flex shrink-0 gap-1">
              <button aria-label={`Edit ${r.name}`} className="grid h-11 w-11 place-items-center rounded-full hover:bg-sand" onClick={() => { setForm({ ...r }); setError(""); }}><Pencil size={18} /></button>
              <button aria-label={`Delete ${r.name}`} disabled={busy} className="grid h-11 w-11 place-items-center rounded-full text-rust hover:bg-rust-soft"
                onClick={() => { if (confirm(`Delete "${r.name}"?`)) go(async () => { await deleteRule(r.id); }); }}><Trash2 size={18} /></button>
            </div>
          </li>
        ))}
      </ul>

      {form && (
        <form
          className="mt-4 space-y-4 rounded-3xl border border-ink bg-white p-5"
          onSubmit={(e) => {
            e.preventDefault();
            setError("");
            go(async () => { const r = await saveRule(form); if (r.ok) setForm(null); else setError(r.error); });
          }}
        >
          <h3 className="text-2xl">{form.id ? "Edit special price" : "New special price"}</h3>
          {error && <p role="alert" className="rounded-xl bg-rust-soft px-3 py-2 text-sm text-rust">{error}</p>}
          <div>
            <label className={lbl} htmlFor="r-name">Name</label>
            <input id="r-name" className={field} value={form.name} onChange={(e) => set({ name: e.target.value })} placeholder="Weekend, Ashara, Diwali" required />
          </div>

          <div>
            <p className={lbl}>When</p>
            <div className={`grid gap-2 ${form.kind === "hijri" ? "grid-cols-3" : "grid-cols-2"}`}>
              {/* The Fatemi option is only offered when editing an older price that already uses it. */}
              {(([["weekday", "Days of week"], ["dates", "Dates"], ["hijri", "Fatemi date"]] as const).filter(([k]) => k !== "hijri" || form.kind === "hijri")).map(([k, t]) => (
                <button type="button" key={k} aria-pressed={form.kind === k} onClick={() => set({ kind: k })}
                  className={`min-h-11 rounded-xl border px-2 text-sm ${form.kind === k ? "border-ink bg-ink text-white" : "border-line"}`}>{t}</button>
              ))}
            </div>
          </div>

          {form.kind === "weekday" && (
            <div className="flex flex-wrap gap-2" role="group" aria-label="Days">
              {DAYS.map((d, i) => {
                const on = form.weekdays.includes(i);
                return <button type="button" key={d} aria-pressed={on} className={`min-h-11 min-w-14 rounded-full border px-3 text-sm ${on ? "border-palm bg-palm text-white" : "border-line"}`}
                  onClick={() => set({ weekdays: on ? form.weekdays.filter((x) => x !== i) : [...form.weekdays, i] })}>{d}</button>;
              })}
            </div>
          )}

          {form.kind === "dates" && (
            <div className="grid grid-cols-2 gap-3">
              <p className="col-span-2 -mb-1 text-sm text-slate">Choose English dates. The Fatemi date is shown under each one. For a single night, pick the same date twice.</p>
              <div><label className={lbl} htmlFor="r-from">First night</label><input id="r-from" type="date" className={field} value={form.from} onChange={(e) => set({ from: e.target.value, to: form.to < e.target.value ? e.target.value : form.to })} required />{form.from && <p className="mt-1 text-sm text-gold">{fatemiLabel(form.from)}</p>}</div>
              <div><label className={lbl} htmlFor="r-to">Last night</label><input id="r-to" type="date" className={field} min={form.from} value={form.to} onChange={(e) => set({ to: e.target.value })} required />{form.to && <p className="mt-1 text-sm text-gold">{fatemiLabel(form.to)}</p>}</div>
            </div>
          )}

          {form.kind === "hijri" && (
            <div className="space-y-3">
              <div>
                <label className={lbl} htmlFor="r-fest">Quick pick</label>
                <select id="r-fest" className={field} defaultValue="" onChange={(e) => {
                  const f = FESTIVALS[Number(e.target.value)];
                  if (f) set({ hMonthFrom: f.fromM, hDayFrom: f.fromD, hMonthTo: f.toM, hDayTo: f.toD, name: form.name || f.name });
                }}>
                  <option value="" disabled>Choose a festival</option>
                  {FESTIVALS.map((f, i) => <option key={f.name} value={i}>{f.name}</option>)}
                </select>
              </div>
              <div className="grid grid-cols-[4.5rem_1fr] items-end gap-2">
                <div><label className={lbl} htmlFor="h1d">From day</label><input id="h1d" type="number" min={1} max={30} className={field} value={form.hDayFrom} onChange={(e) => set({ hDayFrom: Number(e.target.value) })} /></div>
                <div><label className={lbl} htmlFor="h1m">Month</label><select id="h1m" className={field} value={form.hMonthFrom} onChange={(e) => set({ hMonthFrom: Number(e.target.value) })}>{FATEMI_MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}</select></div>
                <div><label className={lbl} htmlFor="h2d">To day</label><input id="h2d" type="number" min={1} max={30} className={field} value={form.hDayTo} onChange={(e) => set({ hDayTo: Number(e.target.value) })} /></div>
                <div><label className={lbl} htmlFor="h2m">Month</label><select id="h2m" className={field} value={form.hMonthTo} onChange={(e) => set({ hMonthTo: Number(e.target.value) })}>{FATEMI_MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}</select></div>
              </div>
              <p className="text-xs text-slate">Repeats automatically every Hijri year.</p>
            </div>
          )}

          <div>
            <p className={lbl}>Price</p>
            <div className="mb-2 grid grid-cols-2 gap-2">
              {([["percent", "Change by %"], ["set", "Fixed price"]] as const).map(([k, t]) => (
                <button type="button" key={k} aria-pressed={form.mode === k} onClick={() => set({ mode: k, value: k === "set" ? 0 : 20 })}
                  className={`min-h-11 rounded-xl border text-sm ${form.mode === k ? "border-ink bg-ink text-white" : "border-line"}`}>{t}</button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <span className="text-slate">{form.mode === "set" ? "₹" : "%"}</span>
              <input aria-label="Price value" type="number" inputMode="numeric" className={`${field} max-w-40`} value={form.value || ""} onChange={(e) => set({ value: Number(e.target.value) })} required />
              <span className="text-sm text-slate">{form.mode === "set" ? "per night" : "e.g. 20 adds 20%, -10 gives 10% off"}</span>
            </div>
          </div>

          <fieldset>
            <legend className={lbl}>Rooms</legend>
            <label className="mb-2 flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" className="accent-[#1f2733]" checked={form.roomIds.length === 0} onChange={() => set({ roomIds: [] })} /> All rooms</label>
            <div className="grid grid-cols-2 gap-2">
              {rooms.map((r) => (
                <label key={r.id} className="flex min-h-11 items-center gap-2 rounded-xl border border-line px-3 text-sm">
                  <input type="checkbox" className="accent-[#1f2733]" checked={form.roomIds.includes(r.id)}
                    onChange={() => set({ roomIds: form.roomIds.includes(r.id) ? form.roomIds.filter((x) => x !== r.id) : [...form.roomIds, r.id] })} />{r.name}
                </label>
              ))}
            </div>
          </fieldset>

          <div className="flex gap-3">
            <button type="button" className={btnLight} onClick={() => setForm(null)}>Cancel</button>
            <button type="submit" disabled={busy} className={`${btnDark} flex-1`}>{busy ? "Saving..." : "Save price"}</button>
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
      <h2 className="text-3xl">Check a date</h2>
      <p className="mb-3 text-sm text-slate">See what each room costs on any night.</p>
      <label className={lbl} htmlFor="pc">Date</label>
      <input id="pc" type="date" className={`${field} max-w-60`} value={date} onChange={(e) => setDate(e.target.value)} />
      {date && (
        <ul className="mt-3 divide-y divide-line rounded-2xl border border-line bg-white">
          {rooms.map((r) => {
            const p = nightPrice(r.id, date, r.baseRate, rules);
            return (
              <li key={r.id} className="flex items-center justify-between gap-3 px-4 py-3">
                <span>{r.name}</span>
                <span className="text-right">
                  <span className="font-medium">{p.price == null ? "Not set" : money(p.price)}</span>
                  {p.rule && <span className="block text-xs text-gold">{p.rule.name}</span>}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
