"use client";

import { useRef, useState, useTransition } from "react";
import { Camera, Check, ImagePlus, LogIn, LogOut, Plus, Trash2, Undo2 } from "lucide-react";
import { addIdPhoto, removeGuest, removeIdPhoto, saveGuest, saveStaffNote, setArrival, setDeparture, type StayResult } from "@/app/staff/actions";
import { ID_TYPES } from "@/lib/id-types";
import { shrinkImage } from "@/lib/shrink-image";
import { fmtDT, nowIST } from "@/lib/time";
import type { Guest, Stay } from "@/lib/types";

const field = "w-full rounded-xl border border-line bg-white px-3.5 py-3 text-base";
const btnDark = "inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-ink px-6 font-semibold text-white disabled:opacity-50";
const btnLight = "inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-line bg-white px-4 text-sm font-medium disabled:opacity-50";

type Draft = { key: string; id?: string; name: string; its: string; idType: string };
const toDraft = (g: Guest): Draft => ({ key: g.id, id: g.id, name: g.name, its: g.its, idType: g.idType });

export default function StayEditor({ bookingId, bookerName, bookerIts, expectedGuests, initial }: { bookingId: string; bookerName: string; bookerIts: string; expectedGuests: number; initial: Stay }) {
  const [stay, setStay] = useState(initial);
  const [error, setError] = useState("");
  const [busy, go] = useTransition();
  // Guests not saved yet. On a fresh record the first one is the person who booked.
  const [drafts, setDrafts] = useState<Draft[]>(
    initial.guests.length === 0 ? [{ key: "new0", name: bookerName, its: bookerIts.replace(/\s/g, ""), idType: ID_TYPES[0] }] : [],
  );

  const apply = (r: StayResult) => {
    if (r.ok) {
      setStay(r.stay);
      setError("");
    } else setError(r.error);
    return r.ok;
  };
  const run = (fn: () => Promise<StayResult>) => go(async () => void apply(await fn()));

  const idPhotoCount = stay.guests.filter((g) => g.idPhotos.length > 0).length;

  return (
    <div className="mt-8 space-y-8">
      {error && <p role="alert" className="rounded-xl bg-rust-soft px-4 py-3 text-rust">{error}</p>}

      <section aria-labelledby="times">
        <h2 id="times" className="mb-3 text-2xl">Arrival and departure</h2>
        <div className="space-y-3">
          <TimeStep label="Arrived" icon={<LogIn size={20} aria-hidden />} actionLabel="Guests have arrived" value={stay.arrivedAt} busy={busy}
            onSet={(at) => run(() => setArrival(bookingId, at))} onClear={() => run(() => setArrival(bookingId, null))} />
          <TimeStep label="Departed" icon={<LogOut size={20} aria-hidden />} actionLabel="Guests have left" value={stay.departedAt} busy={busy}
            disabledReason={stay.arrivedAt ? "" : "Record the arrival first."}
            onSet={(at) => run(() => setDeparture(bookingId, at))} onClear={() => run(() => setDeparture(bookingId, null))} />
        </div>
      </section>

      <section aria-labelledby="guests">
        <div className="mb-1 flex items-end justify-between gap-3">
          <h2 id="guests" className="text-2xl">Guests</h2>
          <p className="text-sm text-slate">{stay.guests.length} of {expectedGuests} recorded · {idPhotoCount} with ID photo</p>
        </div>
        <p className="mb-3 text-sm text-slate">Name and 8-digit ITS number for everyone staying, and a photo of an ID proof. Photos are private to the owner and staff.</p>
        <div className="space-y-3">
          {stay.guests.map((g) => (
            <GuestCard key={g.id} bookingId={bookingId} guest={g} apply={apply} setError={setError} />
          ))}
          {drafts.map((d) => (
            <GuestCard key={d.key} bookingId={bookingId} draft={d}
              apply={(r) => { const ok = apply(r); if (ok) setDrafts((ds) => ds.filter((x) => x.key !== d.key)); return ok; }}
              onCancel={() => setDrafts((ds) => ds.filter((x) => x.key !== d.key))} setError={setError} />
          ))}
        </div>
        <button type="button" onClick={() => setDrafts((ds) => [...ds, { key: `new${Date.now()}`, name: "", its: "", idType: ID_TYPES[0] }])} className={`${btnLight} mt-3 w-full`}>
          <Plus size={18} aria-hidden /> Add a guest
        </button>
      </section>

      <NoteBox note={stay.staffNote} onSave={(n) => run(() => saveStaffNote(bookingId, n))} busy={busy} />
    </div>
  );
}

function TimeStep({ label, icon, actionLabel, value, busy, disabledReason, onSet, onClear }: {
  label: string; icon: React.ReactNode; actionLabel: string; value: string | null; busy: boolean; disabledReason?: string;
  onSet: (at: string) => void; onClear: () => void;
}) {
  const [custom, setCustom] = useState(false);
  const [at, setAt] = useState("");
  if (value && !custom) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-2xl bg-palm-soft p-4 text-palm">
        <p className="flex items-center gap-2 font-medium">{icon} {label} {fmtDT(value)}</p>
        <div className="flex shrink-0 gap-1">
          <button type="button" className="min-h-11 rounded-full px-3 text-sm underline" onClick={() => { setAt(value); setCustom(true); }}>Change</button>
          <button type="button" aria-label={`Undo ${label.toLowerCase()}`} disabled={busy} className="grid h-11 w-11 place-items-center rounded-full hover:bg-white/60" onClick={() => { if (window.confirm(`Remove the ${label.toLowerCase()} time?`)) onClear(); }}><Undo2 size={18} /></button>
        </div>
      </div>
    );
  }
  return (
    <div className="rounded-2xl border border-line bg-white p-4">
      {disabledReason ? (
        <p className="text-slate">{label}: {disabledReason}</p>
      ) : (
        <>
          {!custom && (
            <button type="button" disabled={busy} className={`${btnDark} w-full`} onClick={() => onSet(nowIST().dt)}>{icon} {actionLabel} now</button>
          )}
          {custom ? (
            <div className="space-y-2">
              <label className="block text-sm font-medium" htmlFor={`t-${label}`}>{label} at</label>
              <input id={`t-${label}`} type="datetime-local" className={field} value={at || nowIST().dt} onChange={(e) => setAt(e.target.value)} />
              <div className="flex gap-2">
                <button type="button" disabled={busy || !at} className={`${btnDark} flex-1`} onClick={() => { onSet(at); setCustom(false); }}>Save time</button>
                <button type="button" className={btnLight} onClick={() => setCustom(false)}>Cancel</button>
              </div>
            </div>
          ) : (
            <button type="button" className="mt-2 min-h-11 w-full text-sm text-slate underline" onClick={() => { setAt(nowIST().dt); setCustom(true); }}>It was at a different time</button>
          )}
        </>
      )}
    </div>
  );
}

function GuestCard({ bookingId, guest, draft, apply, onCancel, setError }: {
  bookingId: string; guest?: Guest; draft?: Draft; apply: (r: StayResult) => boolean; onCancel?: () => void; setError: (e: string) => void;
}) {
  const start: Draft = draft ?? toDraft(guest!);
  const [f, setF] = useState(start);
  const [pending, go] = useTransition();
  const [uploading, setUploading] = useState(false);
  const cam = useRef<HTMLInputElement>(null);
  const pick = useRef<HTMLInputElement>(null);
  const changed = !guest || f.name !== guest.name || f.its !== guest.its || f.idType !== guest.idType;
  const itsBad = f.its.length > 0 && !/^\d{8}$/.test(f.its);

  const save = () => go(async () => void apply(await saveGuest(bookingId, { id: guest?.id, name: f.name, its: f.its, idType: f.idType })));
  const remove = () => {
    if (window.confirm(`Remove ${guest!.name} and their ID photos?`)) go(async () => void apply(await removeGuest(bookingId, guest!.id)));
  };

  async function upload(files: FileList | null) {
    if (!files?.length || !guest) return;
    setUploading(true);
    for (const file of Array.from(files)) {
      const form = new FormData();
      form.set("photo", await shrinkImage(file));
      if (!apply(await addIdPhoto(bookingId, guest.id, form))) break;
    }
    setUploading(false);
    if (cam.current) cam.current.value = "";
    if (pick.current) pick.current.value = "";
  }

  return (
    <div className={`rounded-2xl border bg-white p-4 ${guest ? "border-line" : "border-brass"}`}>
      <div className="space-y-3">
        <label className="block"><span className="mb-1 block text-sm font-medium">Full name</span>
          <input className={field} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} autoComplete="off" maxLength={80} /></label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block"><span className="mb-1 block text-sm font-medium">ITS number</span>
            <input className={field} value={f.its} inputMode="numeric" maxLength={8} placeholder="8 digits" aria-invalid={itsBad}
              onChange={(e) => setF({ ...f, its: e.target.value.replace(/\D/g, "").slice(0, 8) })} />
            {itsBad && <span className="mt-1 block text-xs text-rust">ITS has 8 digits.</span>}
          </label>
          <label className="block"><span className="mb-1 block text-sm font-medium">ID proof</span>
            <select className={field} value={f.idType} onChange={(e) => setF({ ...f, idType: e.target.value })}>
              {ID_TYPES.map((t) => <option key={t}>{t}</option>)}
            </select></label>
        </div>
      </div>

      {changed && (
        <div className="mt-3 flex gap-2">
          <button type="button" className={`${btnDark} flex-1`} disabled={pending || !f.name.trim() || itsBad} onClick={save}>
            <Check size={18} aria-hidden /> {guest ? "Save changes" : "Save guest"}
          </button>
          {onCancel && <button type="button" className={btnLight} onClick={onCancel}>Cancel</button>}
        </div>
      )}

      {guest ? (
        <div className="mt-4">
          <p className="mb-2 text-sm font-medium">ID photo {guest.idPhotos.length === 0 && <span className="font-normal text-rust">· not added yet</span>}</p>
          {guest.idPhotos.length > 0 && (
            <ul className="mb-3 flex flex-wrap gap-2">
              {guest.idPhotos.map((k) => (
                <li key={k} className="relative">
                  <a href={`/staff/id/${k}`} target="_blank" rel="noopener noreferrer" aria-label="Open ID photo">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={`/staff/id/${k}`} alt="ID proof" className="h-24 w-32 rounded-xl border border-line object-cover" />
                  </a>
                  <button type="button" aria-label="Delete this photo" className="absolute -right-2 -top-2 grid h-9 w-9 place-items-center rounded-full bg-white text-rust shadow ring-1 ring-line"
                    onClick={() => { if (window.confirm("Delete this ID photo?")) go(async () => void apply(await removeIdPhoto(bookingId, guest.id, k))); }}>
                    <Trash2 size={16} />
                  </button>
                </li>
              ))}
            </ul>
          )}
          {guest.idPhotos.length < 3 && (
            <div className="grid grid-cols-2 gap-2">
              <button type="button" disabled={uploading} className={btnDark} onClick={() => cam.current?.click()}><Camera size={18} aria-hidden /> Take photo</button>
              <button type="button" disabled={uploading} className={btnLight} onClick={() => pick.current?.click()}><ImagePlus size={18} aria-hidden /> From gallery</button>
              <input ref={cam} type="file" accept="image/*" capture="environment" className="sr-only" onChange={(e) => upload(e.target.files)} aria-label="Take a photo of the ID" />
              <input ref={pick} type="file" accept="image/jpeg,image/png,image/webp" multiple className="sr-only" onChange={(e) => upload(e.target.files)} aria-label="Choose ID photos" />
            </div>
          )}
          {uploading && <p role="status" className="mt-2 text-sm text-slate">Uploading photo…</p>}
          <button type="button" className="mt-3 min-h-11 text-sm text-rust underline" onClick={remove}>Remove this guest</button>
        </div>
      ) : (
        <p className="mt-3 text-sm text-slate">Save the guest first, then you can add their ID photo.</p>
      )}
    </div>
  );
}

function NoteBox({ note, onSave, busy }: { note: string; onSave: (n: string) => void; busy: boolean }) {
  const [v, setV] = useState(note);
  return (
    <section aria-labelledby="note">
      <h2 id="note" className="mb-2 text-2xl">Note for the owner</h2>
      <textarea className={field} rows={3} maxLength={500} value={v} onChange={(e) => setV(e.target.value)} placeholder="For example: one extra mattress given, key deposit taken." />
      {v !== note && <button type="button" disabled={busy} className={`${btnDark} mt-2`} onClick={() => onSave(v)}>Save note</button>}
    </section>
  );
}
