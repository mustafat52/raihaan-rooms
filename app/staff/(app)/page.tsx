import type { Metadata } from "next";
import { getRoomStatuses, getRooms } from "@/lib/data";
import { fmtDate, fmtTime, timePart } from "@/lib/time";
import { datePart } from "@/lib/time";
import { getStaffRows, phase } from "@/lib/staff-data";
import StayCard from "@/components/staff/StayCard";
import InstallCard from "@/components/admin/InstallCard";
import { QuickCleanButton, QuickStayButton } from "@/components/staff/QuickAction";

export const metadata: Metadata = { title: "Today" };
export const dynamic = "force-dynamic";

function Section({
  title,
  count,
  children,
}: {
  title: string;
  count: number;
  children: React.ReactNode;
}) {
  return (
    <section className="mt-7">
      <h2 className="mb-2.5 text-lg">
        {title}
        <span className="ml-2 text-sm font-semibold tabular-nums text-[#7a7e72]">{count}</span>
      </h2>
      <div className="ops-register">{children}</div>
    </section>
  );
}

export default async function StaffToday() {
  const [{ rows, today }, rooms, roomStatuses] = await Promise.all([getStaffRows(), getRooms(), getRoomStatuses()]);
  const names = Object.fromEntries(rooms.map((r) => [r.id, r.name]));

  const arriving = rows.filter((r) => datePart(r.booking.start) === today).sort((a, b) => a.booking.start.localeCompare(b.booking.start));
  const leaving = rows.filter((r) => datePart(r.booking.end) === today && phase(r) !== "coming").sort((a, b) => a.booking.end.localeCompare(b.booking.end));
  // Things that slipped: arrival never recorded, or guests past their departure day still marked as in the rooms.
  const late = [
    ...rows.filter((r) => datePart(r.booking.start) < today && datePart(r.booking.end) >= today && phase(r) === "coming").map((row) => ({ row, focus: "arrival" as const })),
    ...rows.filter((r) => datePart(r.booking.end) < today && phase(r) === "in").map((row) => ({ row, focus: "departure" as const })),
  ];

  // Rooms guests have left (today or yesterday) that staff have not marked
  // cleaned since that departure, plus any room flagged by hand.
  const toClean = new Map<string, { roomId: string; afterBookingId?: string; guest: string; at: string }>();
  for (const r of rows) {
    if (!r.stay?.departedAt) continue;
    for (const room of r.booking.rooms) {
      const st = roomStatuses.get(room.roomId);
      if (st?.status === "ready" && st.cleanedAfterBookingId === r.booking.id) continue;
      if (st?.status === "ready" && st.updatedAt > r.stay.updatedAt && !st.cleanedAfterBookingId) continue;
      toClean.set(room.roomId, { roomId: room.roomId, afterBookingId: r.booking.id, guest: r.booking.name, at: r.stay.departedAt });
    }
  }
  for (const st of roomStatuses.values()) {
    if (st.status === "needs-cleaning" && !toClean.has(st.id)) {
      toClean.set(st.id, { roomId: st.id, guest: "", at: st.updatedAt.slice(0, 16) });
    }
  }
  const inHouse = rows.filter((r) => phase(r) === "in").length;

  const summary = [
    { label: "Arriving", value: arriving.length },
    { label: "Leaving", value: leaving.length },
    { label: "In house", value: inHouse },
    { label: "To clean", value: toClean.size },
  ];

  // One queue in time order: departures, cleaning after them, then arrivals.
  const queue = [
    ...leaving.map((row) => ({ kind: "departure" as const, at: row.booking.end, row })),
    ...[...toClean.values()].map((clean) => ({ kind: "cleaning" as const, at: clean.at, clean })),
    ...arriving.map((row) => ({ kind: "arrival" as const, at: row.booking.start, row })),
  ].sort((a, b) => a.at.localeCompare(b.at));

  return (
    <>
      <header className="border-b border-[#d9d1bf] pb-4">
        <h1 className="text-[1.65rem] leading-tight">Today’s jobs</h1>
        <p className="mt-1 text-sm text-[#5f6459]">{fmtDate(today, "long")} · in time order, room by room.</p>
        <dl className="mt-4 grid grid-cols-4 overflow-hidden rounded-lg border border-[#d9d1bf] bg-[#fffdf7] divide-x divide-[#e3dbc8]">
          {summary.map(({ label, value }) => (
            <div key={label} className={`px-3 py-2.5 ${label === "To clean" && value > 0 ? "bg-[#fbf3df]" : ""}`}>
              <dt className="truncate text-[11px] font-bold uppercase tracking-[0.07em] text-[#5f6459]">{label}</dt>
              <dd className="mt-0.5 text-xl font-semibold leading-none tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
      </header>
      <div className="mt-4">
        <InstallCard storageKey="staff-install-dismissed" />
      </div>

      {late.length > 0 && (
        <Section title="Needs attention" count={late.length}>
          {late.map(({ row, focus }) => (
            <StayCard key={row.booking.id} row={row} roomNames={names} focus={focus} showDate />
          ))}
        </Section>
      )}

      <Section title="Queue" count={queue.length}>
        {queue.length === 0 ? (
          <div className="px-4 py-6">
            <p className="font-semibold">Nothing due today</p>
            <p className="mt-1 text-sm text-[#5f6459]">No arrivals, departures or rooms waiting to be cleaned.</p>
          </div>
        ) : (
          queue.map((job) => {
            if (job.kind === "cleaning") {
              const c = job.clean;
              const room = rooms.find((r) => r.id === c.roomId);
              return (
                <div key={`clean-${c.roomId}`} className="ops-row grid grid-cols-[5.6rem_minmax(0,1fr)] items-center gap-x-3 bg-[#fffdf7] px-4 py-3.5 sm:grid-cols-[8rem_minmax(0,1fr)_auto]">
                  <span className="min-w-0">
                    <span className="block truncate text-xl font-bold leading-tight tracking-tight">
                      {(names[c.roomId] ?? c.roomId).replace(/^Room\s+/i, "")}
                    </span>
                    <span className="mt-0.5 block text-xs font-semibold uppercase tracking-[0.08em] text-[#7a7e72]">{room?.floor ?? "Room"}</span>
                  </span>
                  <span className="min-w-0">
                    <span className="ops-status text-[#7c5a12]">Needs cleaning</span>
                    <span className="mt-1 block text-sm leading-snug text-[#5f6459]">
                      {c.guest ? `After ${c.guest} left` : "Flagged for cleaning"}
                      {c.at ? ` · since ${fmtTime(timePart(c.at))}` : ""}
                    </span>
                  </span>
                  <span className="col-start-2 mt-2 sm:col-start-auto sm:mt-0">
                    <QuickCleanButton roomId={c.roomId} afterBookingId={c.afterBookingId} />
                  </span>
                </div>
              );
            }
            const r = job.row;
            return (
              <StayCard
                key={`${job.kind}-${r.booking.id}`}
                row={r}
                roomNames={names}
                focus={job.kind}
                quick={
                  job.kind === "arrival" && phase(r) === "coming" ? (
                    <QuickStayButton bookingId={r.booking.id} kind="arrival" />
                  ) : job.kind === "departure" && phase(r) === "in" ? (
                    <QuickStayButton bookingId={r.booking.id} kind="departure" />
                  ) : undefined
                }
              />
            );
          })
        )}
      </Section>

      <p className="mt-5 text-sm leading-relaxed text-[#5f6459]">
        Tap a room to open the guest record, add ID photos, or correct an arrival/departure time.
      </p>
    </>
  );
}
