import type { Metadata } from "next";
import { BedDouble, CircleExclamationPoint, LogIn, LogOut, Sparkles, type LucideIcon } from "lucide-react";
import { getRoomStatuses, getRooms } from "@/lib/data";
import { fmtDate } from "@/lib/time";
import { datePart } from "@/lib/time";
import { getStaffRows, phase } from "@/lib/staff-data";
import StayCard from "@/components/staff/StayCard";
import InstallCard from "@/components/admin/InstallCard";
import { EmptyState } from "@/components/admin/Bits";
import { QuickCleanButton, QuickStayButton } from "@/components/staff/QuickAction";

export const metadata: Metadata = { title: "Today" };
export const dynamic = "force-dynamic";

function Section({
  title,
  count,
  icon: Icon,
  tone = "plain",
  children,
}: {
  title: string;
  count: number;
  icon: LucideIcon;
  tone?: "plain" | "alert" | "clean";
  children: React.ReactNode;
}) {
  const chip =
    tone === "alert"
      ? "bg-rust-soft text-rust ring-rust/20"
      : tone === "clean"
        ? "bg-amber-soft text-[#7a5a14] ring-brass/40"
        : "bg-sand-2 text-gold ring-line";
  const pill =
    tone === "alert"
      ? "bg-rust-soft text-rust"
      : tone === "clean"
        ? "bg-amber-soft text-[#7a5a14]"
        : "bg-sand text-ink";
  return (
    <section className="mt-9">
      <div className="mb-3.5 flex items-center gap-2.5">
        <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full ring-1 ${chip}`}>
          <Icon size={18} aria-hidden />
        </span>
        <h2 className="text-[1.65rem] leading-none">{title}</h2>
        <span className={`rounded-full px-2.5 py-1 text-sm font-semibold leading-none tabular-nums ${pill}`}>{count}</span>
      </div>
      <div className="space-y-3">{children}</div>
    </section>
  );
}

export default async function StaffToday() {
  const [{ rows, today }, rooms, roomStatuses] = await Promise.all([getStaffRows(), getRooms(), getRoomStatuses()]);
  const names = Object.fromEntries(rooms.map((r) => [r.id, r.name]));
  const covers = Object.fromEntries(rooms.map((r) => [r.id, r.images[0]]));

  const arriving = rows.filter((r) => datePart(r.booking.start) === today).sort((a, b) => a.booking.start.localeCompare(b.booking.start));
  const leaving = rows.filter((r) => datePart(r.booking.end) === today && phase(r) !== "coming").sort((a, b) => a.booking.end.localeCompare(b.booking.end));
  // Things that slipped: arrival never recorded, or guests past their departure day still marked as in the rooms.
  const late = [
    ...rows.filter((r) => datePart(r.booking.start) < today && datePart(r.booking.end) >= today && phase(r) === "coming").map((row) => ({ row, focus: "arrival" as const })),
    ...rows.filter((r) => datePart(r.booking.end) < today && phase(r) === "in").map((row) => ({ row, focus: "departure" as const })),
  ];

  // Rooms guests have left (today or yesterday) that staff have not marked
  // cleaned since that departure, plus any room flagged by hand.
  const toClean = new Map<string, { roomId: string; afterBookingId?: string; guest: string }>();
  for (const r of rows) {
    if (!r.stay?.departedAt) continue;
    for (const room of r.booking.rooms) {
      const st = roomStatuses.get(room.roomId);
      if (st?.status === "ready" && st.cleanedAfterBookingId === r.booking.id) continue;
      if (st?.status === "ready" && st.updatedAt > r.stay.updatedAt && !st.cleanedAfterBookingId) continue;
      toClean.set(room.roomId, { roomId: room.roomId, afterBookingId: r.booking.id, guest: r.booking.name });
    }
  }
  for (const st of roomStatuses.values()) {
    if (st.status === "needs-cleaning" && !toClean.has(st.id)) {
      toClean.set(st.id, { roomId: st.id, guest: "" });
    }
  }
  const inHouse = rows.filter((r) => phase(r) === "in").length;

  const summary: { label: string; value: number; icon: LucideIcon; highlight?: boolean }[] = [
    { label: "Arriving", value: arriving.length, icon: LogIn },
    { label: "Leaving", value: leaving.length, icon: LogOut },
    { label: "In house", value: inHouse, icon: BedDouble },
    { label: "To clean", value: toClean.size, icon: Sparkles, highlight: toClean.size > 0 },
  ];

  return (
    <>
      <header className="navy-panel relative overflow-hidden rounded-3xl px-5 py-6 text-white shadow-raised sm:px-7 sm:py-7">
        {/* Decorative mehrab arches, echoing the brand mark. */}
        <div aria-hidden className="arch pointer-events-none absolute -right-10 -top-14 h-56 w-32 border border-brass/25" />
        <div aria-hidden className="arch pointer-events-none absolute -right-4 -top-8 h-44 w-24 border border-brass/15" />
        <div className="relative">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brass">{fmtDate(today, "long")}</p>
          <h1 className="mt-2 text-4xl sm:text-5xl">Today</h1>
          <p className="mt-2 max-w-md text-[15px] leading-relaxed text-white/70">
            Arrivals, departures and the rooms to get ready — all in one place.
          </p>
          <div className="mt-6 grid grid-cols-4 gap-2 sm:gap-3">
            {summary.map(({ label, value, icon: Icon, highlight }) => (
              <div
                key={label}
                className={`rounded-2xl px-2 py-3.5 text-center ring-1 sm:px-3 ${
                  highlight ? "bg-brass/20 ring-brass/60" : "bg-white/[0.06] ring-white/10"
                }`}
              >
                <Icon size={18} aria-hidden className={`mx-auto ${highlight ? "text-brass" : "text-brass/80"}`} />
                <p className={`mt-1.5 font-display text-3xl leading-none tabular-nums sm:text-4xl ${highlight ? "text-brass" : "text-white"}`}>
                  {value}
                </p>
                <p
                  className={`mt-1.5 text-[0.6875rem] font-semibold uppercase leading-tight tracking-[0.08em] ${
                    highlight ? "text-amber-soft" : "text-white/65"
                  }`}
                >
                  {label}
                </p>
              </div>
            ))}
          </div>
        </div>
      </header>
      <div className="mt-4">
        <InstallCard storageKey="staff-install-dismissed" />
      </div>

      {late.length > 0 && (
        <Section title="Needs attention" count={late.length} icon={CircleExclamationPoint} tone="alert">
          {late.map(({ row, focus }) => (
            <StayCard key={row.booking.id} row={row} roomNames={names} focus={focus} showDate />
          ))}
        </Section>
      )}

      <Section title="Arriving today" count={arriving.length} icon={LogIn}>
        {arriving.length === 0 ? (
          <EmptyState title="No arrivals today" text="Guests due today will appear here with their room and arrival time." />
        ) : (
          arriving.map((r) => <StayCard key={r.booking.id} row={r} roomNames={names} focus="arrival" quick={phase(r) === "coming" ? <QuickStayButton bookingId={r.booking.id} kind="arrival" /> : undefined} />)
        )}
      </Section>

      {toClean.size > 0 && (
        <Section title="Rooms to clean" count={toClean.size} icon={Sparkles} tone="clean">
          {[...toClean.values()].map((c) => (
            <div
              key={c.roomId}
              className="flex items-center gap-4 rounded-3xl border border-brass/40 bg-white p-3.5 shadow-card transition duration-200 hover:shadow-raised sm:p-4"
            >
              {covers[c.roomId] ? (
                <span className="arch-sm block h-[4.5rem] w-14 shrink-0 overflow-hidden bg-sand ring-1 ring-line">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={covers[c.roomId]} alt="" loading="lazy" decoding="async" width={112} height={144} className="h-full w-full object-cover" />
                </span>
              ) : (
                <span aria-hidden className="arch-sm grid h-[4.5rem] w-14 shrink-0 place-items-center bg-ink text-brass ring-1 ring-brass/40">
                  <BedDouble size={22} aria-hidden />
                </span>
              )}
              <div className="min-w-0 flex-1">
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-soft px-2.5 py-1 text-xs font-semibold text-[#7a5a14]">
                  <Sparkles size={13} aria-hidden /> Needs cleaning
                </span>
                <p className="mt-1.5 truncate text-lg font-semibold leading-snug">{names[c.roomId] ?? c.roomId}</p>
                <p className="truncate text-sm text-slate">{c.guest ? `After ${c.guest} left` : "Flagged for cleaning"}</p>
              </div>
              <div className="shrink-0">
                <QuickCleanButton roomId={c.roomId} afterBookingId={c.afterBookingId} />
              </div>
            </div>
          ))}
        </Section>
      )}

      <Section title="Leaving today" count={leaving.length} icon={LogOut}>
        {leaving.length === 0 ? (
          <EmptyState title="Nobody leaving today" text="Guests due to leave today will appear here with their departure time." />
        ) : (
          leaving.map((r) => <StayCard key={r.booking.id} row={r} roomNames={names} focus="departure" quick={phase(r) === "in" ? <QuickStayButton bookingId={r.booking.id} kind="departure" /> : undefined} />)
        )}
      </Section>
    </>
  );
}
