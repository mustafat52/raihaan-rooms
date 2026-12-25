import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Download } from "lucide-react";
import { getBookings, getRooms } from "@/lib/data";
import { lastMonths, monthStats } from "@/lib/stats";
import { fatemiSpan } from "@/lib/fatemi";
import { datePart, fmtDate, isValidMonth, monthDates, monthLabel, money, shiftMonth, todayIST } from "@/lib/time";

const fmtDateLabel = (dt: string) => fmtDate(datePart(dt), "day");
import { Bar, PageTitle, Stat, StatStrip, card } from "@/components/admin/Bits";

export const metadata: Metadata = { title: "Reports" };

export default async function ReportsPage({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { m } = await searchParams;
  const thisMonth = todayIST().slice(0, 7);
  const ym = m && isValidMonth(m) ? m : thisMonth;
  const [bookings, rooms] = await Promise.all([getBookings(), getRooms()]);
  const s = monthStats(ym, bookings, rooms);
  const hist = lastMonths(ym, 6, bookings, rooms);
  const d = monthDates(ym);
  const maxRev = Math.max(...hist.map((h) => h.revenue), 1);
  const topMax = Math.max(...s.perRoom.map((r) => r.nights), 1);
  const nav = "grid h-11 w-11 place-items-center rounded-full border border-line bg-white hover:bg-sand-2";

  return (
    <div className="mx-auto max-w-3xl">
      <PageTitle title="Reports">
        <a
          href={`/admin/reports/export?m=${ym}`}
          className="inline-flex min-h-11 items-center gap-2 rounded-full border border-line bg-white px-5 text-sm font-medium hover:bg-sand-2"
        >
          <Download size={16} aria-hidden /> Export CSV
        </a>
      </PageTitle>
      <div className="mb-5 flex items-center justify-between">
        <Link href={`/admin/reports?m=${shiftMonth(ym, -1)}`} aria-label="Previous month" className={nav}><ChevronLeft size={20} /></Link>
        <div className="text-center">
          <p className="font-display text-3xl leading-none">{monthLabel(ym)}</p>
          <p className="mt-1 text-sm text-gold">{fatemiSpan(d[0], d[d.length - 1])}</p>
        </div>
        <Link href={`/admin/reports?m=${shiftMonth(ym, 1)}`} aria-label="Next month" className={nav}><ChevronRight size={20} /></Link>
      </div>

      <StatStrip>
        <Stat label="Earned" value={money(s.revenue)} hint="By check-in month" />
        <Stat label="Bookings" value={s.bookings} />
        <Stat label="Nights booked" value={s.nights} />
        <Stat label="Rooms filled" value={`${s.occupancy}%`} hint="Of all nights available" />
      </StatStrip>

      <section className={`${card} mt-6`}>
        <h2 className="text-3xl">Top rooms</h2>
        {s.perRoom.every((r) => r.nights === 0) ? (
          <p className="mt-3 text-slate">No confirmed bookings this month.</p>
        ) : (
          <ol className="mt-4 space-y-4">
            {s.perRoom.map((r, i) => (
              <li key={r.roomId}>
                <div className="mb-1 flex justify-between gap-3 text-sm">
                  <span className="font-medium">{i + 1}. {r.name}</span>
                  <span className="text-slate">{r.nights} nights · {money(r.revenue)}</span>
                </div>
                <Bar value={r.nights} max={topMax} />
              </li>
            ))}
          </ol>
        )}
      </section>

      {(() => {
        const dues = bookings
          .filter((b) => b.status === "confirmed" && datePart(b.end) >= todayIST())
          .map((b) => ({ b, balance: Math.max(0, b.rooms.reduce((sum, r) => sum + (r.amount ?? 0), 0) - b.advance) }))
          .filter((x) => x.balance > 0)
          .sort((a, b2) => a.b.start.localeCompare(b2.b.start));
        if (dues.length === 0) return null;
        return (
          <section className={`${card} mt-6`}>
            <h2 className="text-3xl">Balance still to collect</h2>
            <p className="mt-1 text-sm text-slate">
              {money(dues.reduce((sum, x) => sum + x.balance, 0))} across {dues.length} upcoming{" "}
              {dues.length === 1 ? "booking" : "bookings"}.
            </p>
            <ul className="mt-4 divide-y divide-line">
              {dues.slice(0, 10).map(({ b, balance }) => (
                <li key={b.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                  <Link href={`/admin/bookings/${b.id}`} className="font-medium underline-offset-2 hover:underline">
                    {b.name}
                  </Link>
                  <span className="text-slate">{fmtDateLabel(b.start)}</span>
                  <span className="font-medium">{money(balance)}</span>
                </li>
              ))}
            </ul>
          </section>
        );
      })()}

      <section className={`${card} mt-6`}>
        <h2 className="text-3xl">Last 6 months</h2>
        <ul className="mt-4 space-y-4">
          {hist.map((h) => (
            <li key={h.ym}>
              <div className="mb-1 flex justify-between gap-3 text-sm">
                <Link href={`/admin/reports?m=${h.ym}`} className="font-medium underline-offset-2 hover:underline">{monthLabel(h.ym)}</Link>
                <span className="text-slate">{money(h.revenue)} · {h.nights} nights</span>
              </div>
              <Bar value={h.revenue} max={maxRev} tone="gold" />
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
