"use client";

import { useRef, useState, useTransition } from "react";
import { Camera, Check, CircleAlert, ImagePlus, LogIn, LogOut, Plus, Trash2, Undo2 } from "lucide-react";
import { checkInStatus, validIts, validPhone, type GuestInput } from "@/lib/operations";
import type { StayResult } from "@/lib/stay-service";
import { ID_TYPES } from "@/lib/id-types";
import { shrinkImage } from "@/lib/shrink-image";
import { fmtDT, nowIST } from "@/lib/time";
import type { Guest, Stay } from "@/lib/types";

const field = "min-h-12 w-full rounded-lg border border-[#c9bfa6] bg-white px-3 py-2.5 text-base focus:border-[#3d5c40] focus:outline-none focus:ring-2 focus:ring-[#3d5c40]/25";
const btnDark = "inline-flex min-h-12 items-center justify-center gap-2 rounded-lg border border-[#22251f] bg-[#22251f] px-5 font-semibold text-white hover:bg-[#34382f] disabled:opacity-50";
const btnLight = "inline-flex min-h-12 items-center justify-center gap-2 rounded-lg border border-[#c9bfa6] bg-white px-4 text-sm font-semibold hover:bg-[#faf6ea] disabled:opacity-50";

type Draft = { key: string; id?: string; name: string; phone: string; its: string; idType: string };
export type StayActions = {
  setArrival: (bookingId: string, at: string | null) => Promise<StayResult>;
  setDeparture: (bookingId: string, at: string | null) => Promise<StayResult>;
  saveNote: (bookingId: string, note: string) => Promise<StayResult>;
  saveGuest: (bookingId: string, input: GuestInput) => Promise<StayResult>;
  removeGuest: (bookingId: string, guestId: string) => Promise<StayResult>;
  addIdPhoto: (bookingId: string, guestId: string, form: FormData) => Promise<StayResult>;
  removeIdPhoto: (bookingId: string, guestId: string, key: string) => Promise<StayResult>;
};
const toDraft = (g: Guest): Draft => ({ key: g.id, id: g.id, name: g.name, phone: g.phone ?? "", its: g.its, idType: g.idType });

export default function StayEditor({ bookingId, bookerName, bookerPhone, bookerIts, expectedGuests, initial, actions, idBase, noteLabel = "Note for the owner" }: {
  bookingId: string; bookerName: string; bookerPhone: string; bookerIts: string; expectedGuests: number; initial: Stay;
  actions: StayActions; idBase: "/admin/id" | "/staff/id"; noteLabel?: string;
}) {
  const [stay, setStay] = useState(initial);
  const [error, setError] = useState("");
  const [busy, go] = useTransition();
  // Guests not saved yet. On a fresh record the first one is the person who booked.
  const [drafts, setDrafts] = useState<Draft[]>(
    initial.guests.length === 0 ? [{ key: "new0", name: bookerName, phone: bookerPhone, its: bookerIts.replace(/\s/g, ""), idType: ID_TYPES[0] }] : [],
  );

  const apply = (r: StayResult) => {
    if (r.ok) {
      setStay(r.stay);
      setError("");
    } else setError(r.error);
    return r.ok;
  };
  const run = (fn: () => Promise<StayResult>) => go(async () => void apply(await fn()));

  const status = checkInStatus(stay, expectedGuests);

  return (
    <div className="mt-7 space-y-8">
      {error && <p role="alert" className="rounded-lg border border-[#d8a99d] bg-[#f7e9e4] px-4 py-3 text-[#8f3d31]">{error}</p>}

      <section aria-labelledby="times">
        <h2 id="times" className="mb-2.5 text-lg">Arrival and departure</h2>
        <div className="space-y-3">
          <TimeStep label="Arrived" icon={<LogIn size={20} aria-hidden />} actionLabel="Guests have arrived" value={stay.arrivedAt} busy={busy}
            onSet={(at) => run(() => actions.setArrival(bookingId, at))} onClear={() => run(() => actions.setArrival(bookingId, null))} />
          <TimeStep label="Departed" icon={<LogOut size={20} aria-hidden />} actionLabel="Guests have left" value={stay.departedAt} busy={busy}
            disabledReason={stay.arrivedAt ? "" : "Record the arrival first."}
            onSet={(at) => run(() => actions.setDeparture(bookingId, at))} onClear={() => run(() => actions.setDeparture(bookingId, null))} />
        </div>
      </section>

      <section aria-labelledby="guests">
        <div className="mb-1 flex items-end justify-between gap-3">
          <h2 id="guests" className="text-lg">Arrival guest details</h2>
          <p className="text-sm text-[#5f6459]">{status.completeGuests} of {expectedGuests} complete</p>
        </div>
        <div className={`mb-3 flex gap-2 rounded-lg border px-3.5 py-3 text-sm ${status.complete ? "border-[#b9c4b2] bg-[#eef0e6] text-[#3d5c40]" : "border-[#d9c48f] bg-[#faf3df] text-[#6d5310]"}`} role="status">
          {status.complete ? <Check size={18} className="mt-0.5 shrink-0" aria-hidden /> : <CircleAlert size={18} className="mt-0.5 shrink-0" aria-hidden />}
          <p><strong>{status.complete ? "Check-in details complete." : "Check-in details pending."}</strong>{" "}
            {status.recorded} guest{status.recorded === 1 ? "" : "s"} recorded; {status.completeGuests} of {expectedGuests} with name, phone and ITS.{" "}
            {status.idCollected ? `One ID collected from ${status.idGuestName}.` : "Collect an ID photo from any one guest."}
          </p>
        </div>
        <p className="mb-3 text-sm text-[#5f6459]">Record name, phone number and 8-digit ITS for every guest. An ID photo is needed for any one guest only, not for everyone. Photos are private to the owner and staff.</p>
        <div className="space-y-3">
          {stay.guests.map((g) => (
            <GuestCard key={g.id} bookingId={bookingId} guest={g} apply={apply} setError={setError} actions={actions} idBase={idBase} idAlreadyCollected={status.idCollected} />
          ))}
          {drafts.map((d) => (
            <GuestCard key={d.key} bookingId={bookingId} draft={d} actions={actions} idBase={idBase} idAlreadyCollected={status.idCollected}
              apply={(r) => { const ok = apply(r); if (ok) setDrafts((ds) => ds.filter((x) => x.key !== d.key)); return ok; }}
              onCancel={() => setDrafts((ds) => ds.filter((x) => x.key !== d.key))} setError={setError} />
          ))}
        </div>
        <button type="button" onClick={() => setDrafts((ds) => [...ds, { key: `new${Date.now()}`, name: "", phone: "", its: "", idType: ID_TYPES[0] }])} className={`${btnLight} mt-3 w-full`}>
          <Plus size={18} aria-hidden /> Add a guest
        </button>
      </section>

      <NoteBox note={stay.staffNote} label={noteLabel} onSave={(n) => run(() => actions.saveNote(bookingId, n))} busy={busy} />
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
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#b9c4b2] bg-[#eef0e6] p-4 text-[#3d5c40]">
        <p className="flex items-center gap-2 font-medium">{icon} {label} {fmtDT(value)}</p>
        <div className="flex shrink-0 gap-1">
          <button type="button" className="min-h-11 rounded-lg px-3 text-sm font-semibold underline underline-offset-4" onClick={() => { setAt(value); setCustom(true); }}>Change</button>
          <button type="button" aria-label={`Undo ${label.toLowerCase()}`} disabled={busy} className="grid h-11 w-11 place-items-center rounded-lg hover:bg-white/70" onClick={() => { if (window.confirm(`Remove the ${label.toLowerCase()} time?`)) onClear(); }}><Undo2 size={18} /></button>
        </div>
      </div>
    );
  }
  return (
    <div className="rounded-lg border border-[#d9d1bf] bg-[#fffdf7] p-4">
      {disabledReason ? (
        <p className="text-[#5f6459]">{label}: {disabledReason}</p>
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
            <button type="button" className="mt-2 min-h-11 w-full text-sm text-[#5f6459] underline" onClick={() => { setAt(nowIST().dt); setCustom(true); }}>It was at a different time</button>
          )}
        </>
      )}
    </div>
  );
}

function GuestCard({ bookingId, guest, draft, apply, onCancel, setError, actions, idBase, idAlreadyCollected }: {
  bookingId: string; guest?: Guest; draft?: Draft; apply: (r: StayResult) => boolean; onCancel?: () => void; setError: (e: string) => void;
  actions: StayActions; idBase: string; idAlreadyCollected: boolean;
}) {
  const start: Draft = draft ?? toDraft(guest!);
  const [f, setF] = useState(start);
  const [pending, go] = useTransition();
  const [uploading, setUploading] = useState(false);
  const cam = useRef<HTMLInputElement>(null);
  const pick = useRef<HTMLInputElement>(null);
  const changed = !guest || f.name !== guest.name || f.phone !== (guest.phone ?? "") || f.its !== guest.its || f.idType !== guest.idType;
  const itsBad = f.its.length > 0 && !validIts(f.its);
  const phoneBad = f.phone.length > 0 && !validPhone(f.phone);
  const canSave = f.name.trim().length >= 2 && validPhone(f.phone) && validIts(f.its);

  const save = () => go(async () => void apply(await actions.saveGuest(bookingId, { id: guest?.id, name: f.name, phone: f.phone, its: f.its, idType: f.idType })));
  const remove = () => {
    if (window.confirm(`Remove ${guest!.name} and their ID photos?`)) go(async () => void apply(await actions.removeGuest(bookingId, guest!.id)));
  };

  async function upload(files: FileList | null) {
    if (!files?.length || !guest) return;
    setUploading(true);
    for (const file of Array.from(files)) {
      const form = new FormData();
      form.set("photo", await shrinkImage(file));
      if (!apply(await actions.addIdPhoto(bookingId, guest.id, form))) break;
    }
    setUploading(false);
    if (cam.current) cam.current.value = "";
    if (pick.current) pick.current.value = "";
  }

  return (
    <div className={`rounded-lg border bg-[#fffdf7] p-4 ${guest ? "border-[#d9d1bf]" : "border-[#b9ae94]"}`}>
      <div className="space-y-3">
        <label className="block"><span className="mb-1 block text-sm font-medium">Full name *</span>
          <input className={field} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} autoComplete="off" maxLength={80} /></label>
        <label className="block"><span className="mb-1 block text-sm font-medium">Phone number *</span>
          <input className={field} value={f.phone} inputMode="tel" autoComplete="tel" maxLength={25} placeholder="98765 43210" aria-invalid={phoneBad}
            onChange={(e) => setF({ ...f, phone: e.target.value })} />
          {phoneBad && <span className="mt-1 block text-xs text-[#8f3d31]">Enter 10 to 15 digits.</span>}
          {guest && !guest.phone && <span className="mt-1 block text-xs text-[#7c5a12]">Phone was not recorded earlier — add it now.</span>}
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block"><span className="mb-1 block text-sm font-medium">ITS number *</span>
            <input className={field} value={f.its} inputMode="numeric" maxLength={8} placeholder="8 digits" aria-invalid={itsBad}
              onChange={(e) => setF({ ...f, its: e.target.value.replace(/\D/g, "").slice(0, 8) })} />
            {itsBad && <span className="mt-1 block text-xs text-[#8f3d31]">ITS has 8 digits.</span>}
          </label>
          <label className="block"><span className="mb-1 block text-sm font-medium">ID proof</span>
            <select className={field} value={f.idType} onChange={(e) => setF({ ...f, idType: e.target.value })}>
              {ID_TYPES.map((t) => <option key={t}>{t}</option>)}
            </select></label>
        </div>
      </div>

      {changed && (
        <div className="mt-3 flex gap-2">
          <button type="button" className={`${btnDark} flex-1`} disabled={pending || !canSave} onClick={save}>
            <Check size={18} aria-hidden /> {guest ? "Save changes" : "Save guest"}
          </button>
          {onCancel && <button type="button" className={btnLight} onClick={onCancel}>Cancel</button>}
        </div>
      )}

      {guest ? (
        <div className="mt-4">
          <p className="mb-2 text-sm font-medium">ID photo{" "}
            {guest.idPhotos.length > 0
              ? <span className="font-normal text-[#3d5c40]">· collected from this guest</span>
              : idAlreadyCollected
                ? <span className="font-normal text-[#5f6459]">· optional, one ID is already collected</span>
                : <span className="font-normal text-[#8f3d31]">· needed from any one guest</span>}
          </p>
          {guest.idPhotos.length > 0 && (
            <ul className="mb-3 flex flex-wrap gap-2">
              {guest.idPhotos.map((k) => (
                <li key={k} className="relative">
                  <a href={`${idBase}/${k}`} target="_blank" rel="noopener noreferrer" aria-label="Open ID photo">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={`${idBase}/${k}`} alt="ID proof" className="h-24 w-32 rounded-lg border border-[#d9d1bf] object-cover" />
                  </a>
                  <button type="button" aria-label="Delete this photo" className="absolute -right-2 -top-2 grid h-11 w-11 place-items-center rounded-lg border border-[#d9d1bf] bg-white text-[#8f3d31]"
                    onClick={() => { if (window.confirm("Delete this ID photo?")) go(async () => void apply(await actions.removeIdPhoto(bookingId, guest.id, k))); }}>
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
          {uploading && <p role="status" className="mt-2 text-sm text-[#5f6459]">Uploading photo…</p>}
          <button type="button" className="mt-3 min-h-11 text-sm text-[#8f3d31] underline" onClick={remove}>Remove this guest</button>
        </div>
      ) : (
        <p className="mt-3 text-sm text-[#5f6459]">Save the guest first. Then an ID photo can be added here if this is the one guest whose ID is being collected.</p>
      )}
    </div>
  );
}

function NoteBox({ note, label, onSave, busy }: { note: string; label: string; onSave: (n: string) => void; busy: boolean }) {
  const [v, setV] = useState(note);
  return (
    <section aria-labelledby="note">
      <h2 id="note" className="mb-2 text-lg">{label}</h2>
      <textarea className={field} rows={3} maxLength={500} value={v} onChange={(e) => setV(e.target.value)} placeholder="For example: one extra mattress given, key deposit taken." />
      {v !== note && <button type="button" disabled={busy} className={`${btnDark} mt-2`} onClick={() => onSave(v)}>Save note</button>}
    </section>
  );
}
