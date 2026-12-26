"use client";

import { useRef, useState, useTransition } from "react";
import { ArrowLeft, ArrowRight, ImagePlus, Star, Trash2 } from "lucide-react";
import type { AdminRoom } from "@/lib/data";
import { addRoomPhoto, saveRoomDetails, setRoomPhotos } from "@/app/admin/actions";
import { btnDark, btnLight, card, field } from "./Bits";

/** Shrinks a phone photo (often 4 MB or more) to about 300 KB before it is sent. */
async function shrink(file: File): Promise<File> {
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas");
    c.width = Math.round(bmp.width * scale);
    c.height = Math.round(bmp.height * scale);
    c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
    bmp.close();
    const blob = await new Promise<Blob | null>((res) => c.toBlob(res, "image/webp", 0.82));
    const out = blob && blob.type === "image/webp" ? blob : await new Promise<Blob | null>((res) => c.toBlob(res, "image/jpeg", 0.85));
    if (!out) return file;
    const ext = out.type === "image/webp" ? "webp" : "jpg";
    return new File([out], `photo.${ext}`, { type: out.type });
  } catch {
    return file;
  }
}

export default function RoomEditor({ room }: { room: AdminRoom }) {
  return (
    <div className="space-y-9">
      <Photos room={room} />
      <Details room={room} />
    </div>
  );
}

function Photos({ room }: { room: AdminRoom }) {
  const [images, setImages] = useState(room.images);
  const [msg, setMsg] = useState("");
  const [progress, setProgress] = useState("");
  const [busy, go] = useTransition();
  const input = useRef<HTMLInputElement>(null);

  function apply(next: string[]) {
    const before = images;
    setImages(next);
    setMsg("");
    go(async () => {
      const r = await setRoomPhotos(room.id, next);
      if (!r.ok) {
        setImages(before);
        setMsg(r.error);
      }
    });
  }

  const move = (i: number, d: number) => {
    const j = i + d;
    if (j < 0 || j >= images.length) return;
    const next = [...images];
    [next[i], next[j]] = [next[j], next[i]];
    apply(next);
  };
  const cover = (i: number) => apply([images[i], ...images.filter((_, k) => k !== i)]);
  const remove = (i: number) => {
    if (window.confirm("Delete this photo from the room?")) apply(images.filter((_, k) => k !== i));
  };

  async function add(files: FileList | null) {
    if (!files || files.length === 0) return;
    setMsg("");
    const list = Array.from(files);
    let latest = images;
    for (let n = 0; n < list.length; n++) {
      setProgress(`Adding photo ${n + 1} of ${list.length}…`);
      const form = new FormData();
      form.set("photo", await shrink(list[n]));
      const r = await addRoomPhoto(room.id, form);
      if (!r.ok) {
        setMsg(`${list[n].name}: ${r.error}`);
        break;
      }
      latest = r.images;
      setImages(r.images);
    }
    setProgress("");
    if (input.current) input.current.value = "";
    setImages(latest);
  }

  return (
    <section>
      <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg">Photos</h2>
          <p className="text-sm text-[#5f6459]">The first photo is the cover shown on the website. Changes here save straight away.</p>
        </div>
        <label className={`${btnDark} cursor-pointer ${progress ? "pointer-events-none opacity-60" : ""}`}>
          <ImagePlus size={18} aria-hidden /> Add photos
          <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" multiple className="sr-only" disabled={!!progress} onChange={(e) => add(e.target.files)} />
        </label>
      </div>
      {progress && <p role="status" className="mb-3 text-sm text-[#5f6459]">{progress}</p>}
      {msg && <p role="alert" className="mb-3 rounded-xl bg-rust-soft px-3 py-2 text-sm text-[#8f3d31]">{msg}</p>}

      {images.length === 0 ? (
        <div className={`${card} text-center text-[#5f6459]`}>No photos yet. Tap “Add photos” to choose some from your phone or computer.</div>
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {images.map((src, i) => (
            <li key={src} className="overflow-hidden rounded-lg border border-[#d9d1bf] bg-[#fffdf7]">
              <div className="relative aspect-[4/3] bg-[#e9e2d2]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={src} alt={`Photo ${i + 1} of ${images.length}`} loading="lazy" className="h-full w-full object-cover" />
                {i === 0 && <span className="absolute left-2 top-2 rounded-md bg-[#22251f] px-2 py-1 text-xs font-semibold text-white">Cover</span>}
              </div>
              <div className="flex items-center justify-between p-1">
                <div className="flex">
                  <IconBtn label="Move earlier" disabled={busy || i === 0} onClick={() => move(i, -1)}><ArrowLeft size={18} /></IconBtn>
                  <IconBtn label="Move later" disabled={busy || i === images.length - 1} onClick={() => move(i, 1)}><ArrowRight size={18} /></IconBtn>
                </div>
                <div className="flex">
                  {i !== 0 && <IconBtn label="Make cover" disabled={busy} onClick={() => cover(i)}><Star size={18} /></IconBtn>}
                  <IconBtn label="Delete photo" disabled={busy} onClick={() => remove(i)} danger><Trash2 size={18} /></IconBtn>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function IconBtn({ label, onClick, disabled, danger, children }: { label: string; onClick: () => void; disabled?: boolean; danger?: boolean; children: React.ReactNode }) {
  return (
    <button type="button" aria-label={label} title={label} disabled={disabled} onClick={onClick}
      className={`grid h-11 w-11 place-items-center rounded-lg hover:bg-[#faf6ea] disabled:opacity-30 ${danger ? "text-[#8f3d31]" : "text-[#22251f]"}`}>
      {children}
    </button>
  );
}

function L({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-medium">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-[#5f6459]">{hint}</span>}
    </label>
  );
}

const KINDS = ["Single", "Double", "Couple", "Family", "Apartment"];

function Details({ room }: { room: AdminRoom }) {
  const [f, setF] = useState({
    name: room.name,
    typeLabel: room.typeLabel,
    category: room.category as string,
    floor: room.floor,
    sleeps: String(room.sleeps),
    beds: room.beds,
    bathroom: room.bathroom,
    kitchen: room.kitchen,
    ac: room.ac,
    tv: room.tv,
    amenities: room.amenities.join("\n"),
    description: room.description,
    baseRate: room.baseRate == null ? "" : String(room.baseRate),
    active: room.active,
  });
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, go] = useTransition();
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => {
    setF((p) => ({ ...p, [k]: v }));
    setMsg(null);
  };

  function save(e: React.FormEvent) {
    e.preventDefault();
    go(async () => {
      const r = await saveRoomDetails(room.id, {
        ...f,
        sleeps: Number(f.sleeps) || 1,
        amenities: f.amenities.split("\n"),
        baseRate: f.baseRate.trim() === "" ? null : Number(f.baseRate),
      });
      setMsg(r.ok ? { ok: true, text: "Saved. The website is updated." } : { ok: false, text: r.error });
    });
  }

  return (
    <form onSubmit={save} className="space-y-5">
      <h2 className="text-lg">Details</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <L label="Room name"><input className={field} value={f.name} onChange={(e) => set("name", e.target.value)} required maxLength={60} /></L>
        <L label="Shown on the card as" hint="For example Single Room or 2 BHK + Kitchen."><input className={field} value={f.typeLabel} onChange={(e) => set("typeLabel", e.target.value)} maxLength={60} /></L>
        <L label="Kind of room" hint="Used by the filters on the Rooms page.">
          <select className={field} value={f.category} onChange={(e) => set("category", e.target.value)}>
            {KINDS.map((k) => <option key={k}>{k}</option>)}
          </select>
        </L>
        <L label="Floor"><input className={field} value={f.floor} onChange={(e) => set("floor", e.target.value)} maxLength={40} /></L>
        <L label="Sleeps (people)"><input className={field} type="number" min={1} max={30} inputMode="numeric" value={f.sleeps} onChange={(e) => set("sleeps", e.target.value)} /></L>
        <L label="Beds"><input className={field} value={f.beds} onChange={(e) => set("beds", e.target.value)} maxLength={80} /></L>
        <L label="Bathroom"><input className={field} value={f.bathroom} onChange={(e) => set("bathroom", e.target.value)} maxLength={60} /></L>
        <L label="Normal price per night (₹)" hint="Weekend and festival prices are set on the Prices page."><input className={field} type="number" min={1} inputMode="numeric" value={f.baseRate} placeholder="Not set" onChange={(e) => set("baseRate", e.target.value)} /></L>
      </div>

      <fieldset>
        <legend className="mb-1 text-sm font-medium">This room has</legend>
        <div className="flex flex-wrap gap-2">
          {([["kitchen", "Kitchen"], ["ac", "Air conditioning"], ["tv", "Television"]] as const).map(([k, label]) => (
            <label key={k} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-[#c9bfa6] bg-white px-3">
              <input type="checkbox" className="h-5 w-5 accent-[#3d5c40]" checked={f[k]} onChange={(e) => set(k, e.target.checked)} /> {label}
            </label>
          ))}
        </div>
      </fieldset>

      <L label="Facilities" hint="One per line, for example Geyser, Wardrobe, Extra mattress.">
        <textarea className={field} rows={5} value={f.amenities} onChange={(e) => set("amenities", e.target.value)} />
      </L>
      <L label="Description" hint="A sentence or two that guests read on the room page.">
        <textarea className={field} rows={3} maxLength={600} value={f.description} onChange={(e) => set("description", e.target.value)} />
      </L>

      <label className="flex min-h-11 cursor-pointer items-center gap-3">
        <input type="checkbox" className="h-5 w-5 accent-[#3d5c40]" checked={f.active} onChange={(e) => set("active", e.target.checked)} />
        <span>Show this room on the website <span className="text-[#5f6459]">(switch off to hide it)</span></span>
      </label>

      <div className="sticky bottom-20 z-10 -mx-1 flex flex-wrap items-center gap-3 rounded-lg border border-[#b9ae94] bg-[#fffdf7] p-3 md:bottom-4">
        <button className={btnDark} disabled={busy}>{busy ? "Saving…" : "Save details"}</button>
        {msg && <p role={msg.ok ? "status" : "alert"} className={`text-sm ${msg.ok ? "text-[#3d5c40]" : "text-[#8f3d31]"}`}>{msg.text}</p>}
      </div>
    </form>
  );
}
