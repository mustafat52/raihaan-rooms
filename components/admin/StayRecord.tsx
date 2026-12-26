import { fmtDT } from "@/lib/time";
import type { Stay } from "@/lib/types";
import { card } from "./Bits";

/** What the staff recorded at the property for this booking. Read only. */
export default function StayRecord({ stay }: { stay: Stay | null }) {
  const has = stay && (stay.arrivedAt || stay.departedAt || stay.guests.length > 0 || stay.staffNote);
  return (
    <section className={`${card} mt-8`} aria-labelledby="stay-record">
      <h2 id="stay-record" className="text-lg">Recorded by staff</h2>
      {!has ? (
        <p className="mt-2 text-[#5f6459]">Nothing recorded yet. Staff add arrival, departure, guest names and ID photos from the staff app.</p>
      ) : (
        <div className="mt-3 space-y-4">
          <dl className="grid gap-3 sm:grid-cols-2">
            <div><dt className="text-xs text-[#5f6459]">Arrived</dt><dd>{stay.arrivedAt ? fmtDT(stay.arrivedAt) : "Not yet"}</dd></div>
            <div><dt className="text-xs text-[#5f6459]">Departed</dt><dd>{stay.departedAt ? fmtDT(stay.departedAt) : "Not yet"}</dd></div>
          </dl>
          {stay.guests.length > 0 && (
            <ul className="ops-register">
              {stay.guests.map((g) => (
                <li key={g.id} className="p-3">
                  <p className="font-medium">{g.name}</p>
                  <p className="text-sm text-[#5f6459]">ITS {g.its || "not recorded"} · {g.idType}</p>
                  {g.idPhotos.length > 0 ? (
                    <div className="mt-2 flex flex-wrap gap-2">
                      {g.idPhotos.map((k) => (
                        <a key={k} href={`/admin/id/${k}`} target="_blank" rel="noopener noreferrer" aria-label={`Open ID photo of ${g.name}`}>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={`/admin/id/${k}`} alt={`ID proof of ${g.name}`} loading="lazy" className="h-20 w-28 rounded-lg border border-[#d9d1bf] object-cover" />
                        </a>
                      ))}
                    </div>
                  ) : (
                    <p className="mt-1 text-sm text-[#8f3d31]">No ID photo</p>
                  )}
                </li>
              ))}
            </ul>
          )}
          {stay.staffNote && <p className="rounded-lg border border-[#e3dbc8] bg-[#faf6ea] p-3 text-sm"><span className="font-medium">Staff note: </span>{stay.staffNote}</p>}
        </div>
      )}
    </section>
  );
}
