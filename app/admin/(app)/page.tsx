import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import { loadAll } from "@/lib/data";
import { dayStatus } from "@/lib/availability";
import { fatemiLabel, festivalOn } from "@/lib/fatemi";
import { addDays, datePart, fmtDate, money, nowIST } from "@/lib/time";
import { monthStats, roomStats } from "@/lib/stats";
import { Bar, Stat, StatStrip, btnDark, card } from "@/components/admin/Bits";
import BookingRow from "@/components/admin/BookingRow";
import InstallCard from "@/components/admin/InstallCard";

export const metadata: Metadata = { title: "Today" };

export default async function TodayPage() {
  const { rooms, bookings, blocks } = await loadAll();
  const now = nowIST();
  const today = now.date;
  const nameOf = (id: string) => rooms.find((r) => r.id === id)?.name ?? id;
  const names = (b: (typeof bookings)[number]) => b.rooms.map((r) => nameOf(r.roomId));

  const confirmed = bookings.filter((b) => b.status === "confirmed");
  const requests = bookings
    .filter((b) => b.status === "pending")
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const arriving = confirmed.filter((b) => datePart(b.start) === today);
  const leaving = confirmed.filter((b) => datePart(b.end) === today);
  const soon = confirmed.filter((b) => datePart(b.start) > today && datePart(b.start) <= addDays(today, 7));

  const active = rooms.filter((r) => r.active);
  const busy = active.filter((r) => {
    const k = dayStatus(r.id, today, bookings, blocks).kind;
    return k === "booked" || k === "blocked";
  }).length;

  const month = monthStats(today.slice(0, 7), bookings, rooms);
  const top = roomStats(bookings, rooms, addDays(today, -90), addDays(today, 1))
    .filter((r) => r.nights > 0)
    .sort((a, b) => b.nights - a.nights)
    .slice(0, 5);
  const festival = festivalOn(today);
  const greeting = now.hour < 12 ? "Good morning" : now.hour < 17 ? "Good afternoon" : "Good evening";

  return (
    <div>
      <div className="relative mb-4 overflow-hidden rounded-2xl bg-ink p-5 text-white md:p-7">
        <div className="relative z-10 flex items-start justify-between gap-3">
          <div>
            <p className="text-white/70">{greeting}</p>
            <h1 className="mt-1 text-3xl md:text-5xl">{fmtDate(today, "long")}</h1>
            <p className="mt-2 text-lg text-brass">{fatemiLabel(today)}</p>
            {festival && <p className="mt-2 inline-block rounded-full bg-brass px-3 py-1 text-xs font-semibold text-ink">{festival}</p>}
          </div>
          <Link href="/admin/bookings/new" className="inline-flex min-h-11 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-brass px-4 text-sm font-semibold text-ink hover:bg-white md:px-6">
            <Plus size={18} aria-hidden /> New<span className="hidden md:inline"> booking</span>
          </Link>
        </div>
        <div className="pointer-events-none absolute -bottom-px right-4 flex items-end gap-2 opacity-70" aria-hidden>
          {[3.5, 5.5, 3.5].map((h, i) => (
            <div key={i} className="arch border border-b-0 border-brass/60" style={{ width: `${h * 0.55}rem`, height: `${h}rem` }} />
          ))}
        </div>
      </div>

      <InstallCard />

      <StatStrip>
        <Stat
          label="New requests"
          value={requests.length}
          hint={requests.length ? "Waiting for your reply" : "Nothing waiting"}
          href="/admin/bookings?f=requests"
          tone={requests.length ? "alert" : "plain"}
        />
        <Stat label="Arriving today" value={arriving.length} href="/admin/bookings?f=upcoming" />
        <Stat label="Leaving today" value={leaving.length} href="/admin/bookings?f=inhouse" />
        <Stat label="Rooms in use tonight" value={`${busy} of ${active.length}`} href="/admin/calendar" />
      </StatStrip>

      {requests.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-3 text-3xl">Needs your reply</h2>
          <div className="space-y-2.5">
            {requests.slice(0, 5).map((b) => (
              <BookingRow key={b.id} booking={b} roomNames={names(b)} reply />
            ))}
          </div>
          {requests.length > 5 && (
            <Link href="/admin/bookings?f=requests" className="mt-3 inline-block text-sm underline underline-offset-4">
              See all {requests.length} requests
            </Link>
          )}
        </section>
      )}

      {(arriving.length > 0 || leaving.length > 0) && (
        <section className="mt-8">
          <h2 className="mb-3 text-3xl">Today</h2>
          <div className="space-y-2.5">
            {arriving.map((b) => (
              <div key={`a${b.id}`}>
                <p className="mb-1 text-xs font-medium text-palm">Arriving</p>
                <BookingRow booking={b} roomNames={names(b)} reply />
              </div>
            ))}
            {leaving.map((b) => (
              <div key={`l${b.id}`}>
                <p className="mb-1 text-xs font-medium text-slate">Leaving</p>
                <BookingRow booking={b} roomNames={names(b)} />
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="mt-8">
        <h2 className="mb-3 text-3xl">Coming up this week</h2>
        {soon.length === 0 ? (
          <p className={`${card} text-slate`}>No confirmed arrivals in the next 7 days.</p>
        ) : (
          <div className="space-y-2.5">
            {soon.map((b) => (
              <BookingRow key={b.id} booking={b} roomNames={names(b)} />
            ))}
          </div>
        )}
      </section>

      <section className="mt-8 grid gap-3 md:grid-cols-2">
        <div className={card}>
          <h2 className="text-3xl">This month</h2>
          <dl className="mt-4 grid grid-cols-2 gap-x-3 gap-y-4 sm:grid-cols-3">
            <div className="col-span-2 sm:col-span-1">
              <dt className="text-xs text-slate">Earned</dt>
              <dd className="font-display text-3xl">{money(month.revenue)}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate">Nights booked</dt>
              <dd className="font-display text-3xl">{month.nights}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate">Rooms filled</dt>
              <dd className="font-display text-3xl">{month.occupancy}%</dd>
            </div>
          </dl>
          <Link href="/admin/reports" className="mt-4 inline-block text-sm underline underline-offset-4">
            Open reports
          </Link>
        </div>

        <div className={card}>
          <h2 className="text-3xl">Top rooms</h2>
          <p className="text-xs text-slate">Nights booked in the last 90 days</p>
          {top.length === 0 ? (
            <p className="mt-4 text-slate">No confirmed bookings yet.</p>
          ) : (
            <ul className="mt-4 space-y-3">
              {top.map((r) => (
                <li key={r.roomId}>
                  <div className="mb-1 flex justify-between text-sm">
                    <span className="font-medium">{r.name}</span>
                    <span className="text-slate">{r.nights} nights</span>
                  </div>
                  <Bar value={r.nights} max={top[0].nights} />
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

    </div>
  );
}
