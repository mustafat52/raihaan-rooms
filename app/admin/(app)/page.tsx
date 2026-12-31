import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { getBlocksEndingFrom, getBookings, getBookingsEndingFrom, getConfirmationMessageSettings, getPayments, getRoomStatuses, getRooms } from "@/lib/data";
import { addMinutes, dayStatus, HOUSEKEEPING_BUFFER_MINUTES, isTransitRequest, needsRoomSuggestions, prefersGroundFloor, recommendRoomsForRequest } from "@/lib/availability";
import { fatemiLabel, festivalOn } from "@/lib/fatemi";
import { fatemiOccasionsOn } from "@/lib/fatemi-occasions";
import { addDays, datePart, fmtDate, fmtTime, money, nowIST, timePart } from "@/lib/time";
import { monthStats, roomStats } from "@/lib/stats";
import { paymentSummary, receivedFor } from "@/lib/payments";
import { Bar, EmptyState } from "@/components/admin/Bits";
import BookingRow from "@/components/admin/BookingRow";
import InstallCard from "@/components/admin/InstallCard";

export const metadata: Metadata = { title: "Today" };

function SectionHead({
  id,
  title,
  count,
  children,
}: {
  id?: string;
  title: string;
  count?: number;
  children?: React.ReactNode;
}) {
  return (
    <div className="mb-2.5 flex items-baseline justify-between gap-3">
      <h2 id={id} className="text-lg">
        {title}
        {count !== undefined && <span className="ml-2 text-sm font-semibold tabular-nums text-[#7a7e72]">{count}</span>}
      </h2>
      {children}
    </div>
  );
}

const FLOOR_ORDER = ["Ground floor", "1st floor", "2nd floor", "3rd floor", "4th floor", "5th floor"];
const floorRank = (floor: string) => {
  const i = FLOOR_ORDER.indexOf(floor);
  return i === -1 ? FLOOR_ORDER.length : i;
};

export default async function TodayPage() {
  await requireAdmin();
  const now = nowIST();
  const today = now.date;
  const [rooms, recent, pending, blocks, roomStatuses, payments, messageSettings] = await Promise.all([
    getRooms(),
    getBookingsEndingFrom(addDays(today, -90)),
    getBookings([{ field: "status", eq: "pending" }]),
    getBlocksEndingFrom(today),
    getRoomStatuses(),
    getPayments(),
    getConfirmationMessageSettings(),
  ]);
  const bookings = [...new Map([...recent, ...pending].map((b) => [b.id, b])).values()];
  const nameOf = (id: string) => rooms.find((r) => r.id === id)?.name ?? id;
  const names = (b: (typeof bookings)[number]) => b.rooms.map((r) => nameOf(r.roomId));

  const confirmed = bookings.filter((b) => b.status === "confirmed");
  const requests = bookings
    .filter((b) => b.status === "pending")
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const arriving = confirmed
    .filter((b) => datePart(b.start) === today)
    .sort((a, b) => a.start.localeCompare(b.start));
  const leaving = confirmed
    .filter((b) => datePart(b.end) === today)
    .sort((a, b) => a.end.localeCompare(b.end));
  const soon = confirmed
    .filter((b) => datePart(b.start) > today && datePart(b.start) <= addDays(today, 7))
    .sort((a, b) => a.start.localeCompare(b.start));

  const active = rooms.filter((r) => r.active);
  const busy = active.filter((r) => {
    const k = dayStatus(r.id, today, bookings, blocks).kind;
    return k === "booked" || k === "blocked";
  }).length;
  const freeTonight = active.length - busy;
  const cleaningCount = active.filter((r) => roomStatuses.get(r.id)?.status === "needs-cleaning").length;

  const dues = confirmed
    .filter((b) => datePart(b.end) >= today)
    .map((b) => ({ b, balance: paymentSummary(b, payments).balance ?? 0 }))
    .filter((x) => x.balance > 0)
    .sort((a, b2) => a.b.start.localeCompare(b2.b.start));
  const duesTotal = dues.reduce((sum, x) => sum + x.balance, 0);

  const month = monthStats(today.slice(0, 7), bookings, rooms);
  const top = roomStats(bookings, rooms, addDays(today, -90), addDays(today, 1))
    .filter((r) => r.nights > 0)
    .sort((a, b) => b.nights - a.nights)
    .slice(0, 5);
  const occasionsToday = fatemiOccasionsOn(today);
  const festival = occasionsToday.length
    ? occasionsToday.map((o) => o.name).join(" · ")
    : festivalOn(today);

  const floors = [...new Set(active.map((r) => r.floor))].sort(
    (a, b) => floorRank(a) - floorRank(b) || a.localeCompare(b),
  );

  const movements = [
    ...leaving.map((b) => ({ key: `out-${b.id}`, at: b.end, kind: "Departure" as const, booking: b })),
    ...arriving.map((b) => ({ key: `in-${b.id}`, at: b.start, kind: "Arrival" as const, booking: b })),
  ].sort((a, b) => a.at.localeCompare(b.at));

  const summary = [
    { label: "Requests waiting", value: String(requests.length), href: "/admin/bookings?f=requests", alert: requests.length > 0 },
    { label: "Arrivals today", value: String(arriving.length), href: "/admin/bookings?f=upcoming", alert: false },
    { label: "Departures today", value: String(leaving.length), href: "/admin/bookings?f=inhouse", alert: false },
    { label: "Rooms to clean", value: String(cleaningCount), href: "#room-board", alert: cleaningCount > 0 },
    { label: "Free tonight", value: `${freeTonight} of ${active.length}`, href: "/admin/calendar", alert: false },
    { label: "Balance due", value: money(duesTotal), href: "/admin/payments", alert: duesTotal > 0 },
  ];

  return (
    <div>
      <header className="mb-5 flex flex-wrap items-end justify-between gap-3 border-b border-[#d9d1bf] pb-4">
        <div className="min-w-0">
          <h1 className="text-[1.65rem] leading-tight md:text-3xl">Today at the house</h1>
          <p className="mt-1 text-sm text-[#5f6459]">
            {fmtDate(today, "long")} · <span className="text-[#7c5a12]">{fatemiLabel(today)}</span>
            {festival && <span> · {festival}</span>}
          </p>
        </div>
      </header>

      <InstallCard />

      <dl className="grid grid-cols-2 overflow-hidden rounded-lg border border-[#d9d1bf] bg-[#fffdf7] sm:grid-cols-3 xl:grid-cols-6 [&>*]:border-[#e3dbc8] max-xl:[&>*:nth-child(n+3)]:border-t sm:max-xl:[&>*:nth-child(n+4)]:border-t max-sm:[&>*:nth-child(odd)]:border-r sm:max-xl:[&>*:nth-child(3n+1)]:border-r sm:max-xl:[&>*:nth-child(3n+2)]:border-r xl:divide-x xl:divide-[#e3dbc8]">
        {summary.map((item) => (
          <div key={item.label}>
            <Link href={item.href} className="block px-4 py-3 hover:bg-[#faf6ea]">
              <dt className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#5f6459]">{item.label}</dt>
              <dd className={`mt-0.5 text-xl font-semibold leading-tight tabular-nums ${item.alert ? "text-[#7c5a12]" : ""}`}>{item.value}</dd>
            </Link>
          </div>
        ))}
      </dl>

      <section className="mt-7" aria-labelledby="room-board">
        <SectionHead id="room-board" title="Room board" count={active.length}>
          <Link href="/admin/calendar" className="inline-flex min-h-11 shrink-0 items-center gap-1 text-sm font-semibold text-[#3d5c40] underline-offset-4 hover:underline">
            Calendar <ArrowRight size={15} aria-hidden />
          </Link>
        </SectionHead>
        <p className="-mt-1 mb-3 text-sm text-[#5f6459]">
          Every room by floor. “Ready at” is two hours after the last guest leaves.
        </p>
        <div className="space-y-5">
          {floors.map((floor) => (
            <div key={floor}>
              <h3 className="mb-1.5 text-xs font-bold uppercase tracking-[0.12em] text-[#7a7e72]">{floor}</h3>
              <ul className="ops-register">
                {active
                  .filter((r) => r.floor === floor)
                  .map((r) => {
                    const st = dayStatus(r.id, today, bookings, blocks);
                    const cleaning = roomStatuses.get(r.id)?.status === "needs-cleaning";
                    const roomBookings = confirmed
                      .filter((b) => b.rooms.some((x) => x.roomId === r.id))
                      .sort((a, b) => a.start.localeCompare(b.start));
                    const current = roomBookings.find((b) => b.start <= now.dt && now.dt < b.end);
                    const tonight = st.kind === "booked" ? st.booking : undefined;
                    const arrivingHere = arriving.find((b) => b.rooms.some((x) => x.roomId === r.id));
                    const leavingHere = leaving.find((b) => b.rooms.some((x) => x.roomId === r.id));
                    const next = roomBookings.find((b) => b.start > now.dt);
                    const previous = [...roomBookings].reverse().find((b) => b.end <= now.dt);
                    const readyAt = previous ? addMinutes(previous.end, HOUSEKEEPING_BUFFER_MINUTES) : null;
                    const inTurnaround = Boolean(readyAt && readyAt > now.dt && !current);
                    const guest = current ?? tonight ?? arrivingHere ?? leavingHere;
                    const balance = guest ? paymentSummary(guest, payments).balance : null;

                    const status =
                      st.kind === "blocked"
                        ? { label: "Locked", cls: "text-[#5f6459]" }
                        : cleaning
                          ? { label: "Needs cleaning", cls: "text-[#7c5a12]" }
                          : current
                            ? { label: "Occupied", cls: "text-[#3d5c40]" }
                            : arrivingHere
                              ? { label: "Arriving today", cls: "text-[#7c5a12]" }
                              : leavingHere
                                ? { label: "Leaving today", cls: "text-[#454a40]" }
                                : inTurnaround
                                  ? { label: "Housekeeping", cls: "text-[#7c5a12]" }
                                  : tonight
                                    ? { label: "Booked tonight", cls: "text-[#3d5c40]" }
                                    : { label: "Free", cls: "text-[#3d5c40]" };

                    const detail =
                      st.kind === "blocked"
                        ? `${st.block.reason || "Locked by owner"} · until ${fmtDate(datePart(st.block.end), "day")} ${fmtTime(timePart(st.block.end))}`
                        : guest
                          ? `${guest.name} · ${guest.adults + guest.children} guest${guest.adults + guest.children === 1 ? "" : "s"} · in ${fmtDate(datePart(guest.start), "day")} ${fmtTime(timePart(guest.start))} · out ${fmtDate(datePart(guest.end), "day")} ${fmtTime(timePart(guest.end))}`
                          : cleaning
                            ? "Flagged for cleaning"
                            : inTurnaround && readyAt
                              ? `Ready at ${fmtTime(timePart(readyAt))}${datePart(readyAt) !== today ? ` ${fmtDate(datePart(readyAt), "day")}` : ""}`
                              : next
                                ? `Next arrival ${fmtDate(datePart(next.start), "day")} ${fmtTime(timePart(next.start))} · ${next.name}`
                                : "No guest tonight";
                    const href = guest ? `/admin/bookings/${guest.id}` : `/admin/bookings/new?date=${today}&room=${r.id}`;

                    return (
                      <li key={r.id}>
                        <Link href={href} className="ops-row grid grid-cols-[5.8rem_minmax(0,1fr)] items-center gap-x-3 gap-y-1 bg-[#fffdf7] px-4 py-3 sm:grid-cols-[7.5rem_minmax(0,1fr)_9rem_7rem]">
                          <span className="text-base font-bold tracking-tight">{r.name.replace(/^Room\s+/i, "")}</span>
                          <span className="min-w-0">
                            <span className="block truncate text-sm text-[#34382f]">{detail}</span>
                            <span className="mt-0.5 block truncate text-xs text-[#7a7e72]">{r.typeLabel} · sleeps {r.sleeps}</span>
                          </span>
                          <span className={`ops-status col-start-2 sm:col-start-auto ${status.cls}`}>{status.label}</span>
                          <span className="col-start-2 text-sm font-semibold tabular-nums sm:col-start-auto sm:text-right">
                            {balance != null && balance > 0 ? (
                              <span className="text-[#8f3d31]">{money(balance)} due</span>
                            ) : guest && balance === 0 ? (
                              <span className="text-[#3d5c40]">Paid</span>
                            ) : (
                              <span className="font-normal text-[#7a7e72]">—</span>
                            )}
                          </span>
                        </Link>
                      </li>
                    );
                  })}
              </ul>
            </div>
          ))}
        </div>
      </section>

      {requests.length > 0 && (
        <section className="mt-8" aria-labelledby="needs-reply">
          <SectionHead id="needs-reply" title="Needs your reply" count={requests.length}>
            {requests.length > 5 && (
              <Link href="/admin/bookings?f=requests" className="text-sm font-semibold text-[#3d5c40] underline-offset-4 hover:underline">
                All requests
              </Link>
            )}
          </SectionHead>
          <div className="ops-register">
            {requests.slice(0, 5).map((b) => {
              const suggestion = needsRoomSuggestions(b)
                ? (() => {
                    const rec = recommendRoomsForRequest({
                      rooms,
                      bookings,
                      blocks,
                      range: { start: b.start, end: b.end },
                      partySize: b.adults + b.children,
                      ignoreBookingId: b.id,
                      preferGroundFloor: prefersGroundFloor(b),
                      roomStatuses: Object.fromEntries([...roomStatuses].map(([rid, st]) => [rid, st.status])),
                    });
                    return rec.suggestions.length
                      ? `Suggested: ${rec.suggestions.slice(0, 3).map((x) => x.room.name.replace(/^Room\s+/i, "")).join(" · ")}`
                      : isTransitRequest(b)
                        ? "No room fits these hours — open for nearest options"
                        : "No room fits these dates — open for nearest options";
                  })()
                : undefined;
              return (
                <BookingRow key={b.id} booking={b} roomNames={names(b)} reply received={receivedFor(b, payments)} suggestion={suggestion} messageSettings={messageSettings} />
              );
            })}
          </div>
        </section>
      )}

      <section className="mt-8" aria-labelledby="movements">
        <SectionHead id="movements" title="Arrivals & departures" count={movements.length} />
        {movements.length === 0 ? (
          <EmptyState title="No movements today" text="Nobody is due to arrive or leave today. The room board above shows who is in tonight." />
        ) : (
          <ol className="ops-register">
            {movements.map(({ key, at, kind, booking: b }) => (
              <li key={key} className="grid grid-cols-[5.2rem_minmax(0,1fr)] sm:grid-cols-[6.5rem_7rem_minmax(0,1fr)]">
                <span className="border-r border-[#e3dbc8] px-3 py-3 text-sm font-bold tabular-nums">{fmtTime(timePart(at))}</span>
                <span className={`hidden px-3 py-3 text-sm font-semibold sm:block ${kind === "Arrival" ? "text-[#3d5c40]" : "text-[#5f6459]"}`}>{kind}</span>
                <div className="min-w-0">
                  <span className="px-4 pt-2 text-xs font-bold uppercase tracking-[0.08em] text-[#7a7e72] sm:hidden">{kind}</span>
                  <BookingRow booking={b} roomNames={names(b)} reply={kind === "Arrival"} received={receivedFor(b, payments)} messageSettings={messageSettings} />
                </div>
              </li>
            ))}
          </ol>
        )}
      </section>

      {dues.length > 0 && (
        <section className="mt-8" aria-labelledby="dues">
          <SectionHead id="dues" title="Balance still to collect" count={dues.length}>
            <Link href="/admin/payments" className="text-sm font-semibold text-[#3d5c40] underline-offset-4 hover:underline">Payments</Link>
          </SectionHead>
          <div className="ops-register">
            {dues.slice(0, 6).map(({ b, balance }) => (
              <Link key={b.id} href={`/admin/bookings/${b.id}`} className="ops-row grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 bg-[#fffdf7] px-4 py-3 sm:grid-cols-[minmax(0,1fr)_10rem_8rem]">
                <span className="min-w-0">
                  <span className="block truncate font-semibold">{b.name}</span>
                  <span className="block truncate text-sm text-[#5f6459]">{names(b).join(", ") || "Room to allot"}</span>
                </span>
                <span className="hidden text-sm text-[#5f6459] sm:block">{fmtDate(datePart(b.start), "day")} {fmtTime(timePart(b.start))}</span>
                <span className="text-right font-semibold tabular-nums text-[#8f3d31]">{money(balance)}</span>
              </Link>
            ))}
          </div>
          <p className="mt-2 text-sm text-[#5f6459]">Total outstanding on upcoming bookings: <b className="text-[#22251f]">{money(duesTotal)}</b></p>
        </section>
      )}

      <section className="mt-8" aria-labelledby="coming-up">
        <SectionHead id="coming-up" title="Coming up this week" count={soon.length} />
        {soon.length === 0 ? (
          <EmptyState title="A quiet week ahead" text="No confirmed arrivals in the next 7 days." />
        ) : (
          <div className="ops-register">
            {soon.map((b) => (
              <BookingRow key={b.id} booking={b} roomNames={names(b)} messageSettings={messageSettings} />
            ))}
          </div>
        )}
      </section>

      <section className="mt-8 grid gap-5 lg:grid-cols-2">
        <div className="rounded-lg border border-[#d9d1bf] bg-[#fffdf7]">
          <div className="flex items-baseline justify-between gap-3 border-b border-[#e3dbc8] px-4 py-3">
            <h2 className="text-base">This month</h2>
            <Link href="/admin/reports" className="text-sm font-semibold text-[#3d5c40] underline-offset-4 hover:underline">Reports</Link>
          </div>
          <dl className="grid grid-cols-3 divide-x divide-[#e3dbc8]">
            <div className="px-4 py-3">
              <dt className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#5f6459]">Earned</dt>
              <dd className="mt-1 text-xl font-semibold tabular-nums">{money(month.revenue)}</dd>
            </div>
            <div className="px-4 py-3">
              <dt className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#5f6459]">Nights</dt>
              <dd className="mt-1 text-xl font-semibold tabular-nums">{month.nights}</dd>
            </div>
            <div className="px-4 py-3">
              <dt className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#5f6459]">Filled</dt>
              <dd className="mt-1 text-xl font-semibold tabular-nums">{month.occupancy}%</dd>
            </div>
          </dl>
          <div className="px-4 pb-4"><Bar value={month.occupancy} max={100} /></div>
        </div>

        <div className="rounded-lg border border-[#d9d1bf] bg-[#fffdf7]">
          <div className="border-b border-[#e3dbc8] px-4 py-3">
            <h2 className="text-base">Busiest rooms</h2>
            <p className="text-xs text-[#7a7e72]">Nights booked in the last 90 days</p>
          </div>
          {top.length === 0 ? (
            <p className="px-4 py-4 text-sm text-[#5f6459]">No confirmed bookings yet.</p>
          ) : (
            <ol>
              {top.map((r) => (
                <li key={r.roomId} className="grid grid-cols-[minmax(0,1fr)_7rem_4.5rem] items-center gap-3 border-b border-[#e3dbc8] px-4 py-2.5 last:border-b-0">
                  <span className="truncate text-sm font-medium">{r.name}</span>
                  <Bar value={r.nights} max={top[0].nights} />
                  <span className="text-right text-sm tabular-nums text-[#5f6459]">{r.nights} nights</span>
                </li>
              ))}
            </ol>
          )}
        </div>
      </section>
    </div>
  );
}
