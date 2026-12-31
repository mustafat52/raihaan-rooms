import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Download } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { getBookings, getExpenses, getPayments, getRooms } from "@/lib/data";
import { cancellationMonthSummary } from "@/lib/cancellation";
import { paymentSummary, receivedFor } from "@/lib/payments";
import { lastMonths, monthStats } from "@/lib/stats";
import { fatemiSpan } from "@/lib/fatemi";
import { datePart, fmtDate, isValidMonth, monthDates, monthLabel, money, shiftMonth, todayIST } from "@/lib/time";

const fmtDateLabel = (dt: string) => fmtDate(datePart(dt), "day");
import { Bar, PageTitle, Stat, StatStrip, card } from "@/components/admin/Bits";

export const metadata: Metadata = { title: "Reports" };

export default async function ReportsPage({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  await requireAdmin();
  const { m } = await searchParams;
  const thisMonth = todayIST().slice(0, 7);
  const ym = m && isValidMonth(m) ? m : thisMonth;
  const [bookings, rooms, payments, expenses] = await Promise.all([getBookings(), getRooms(), getPayments(), getExpenses()]);
  const s = monthStats(ym, bookings, rooms);
  const hist = lastMonths(ym, 6, bookings, rooms);
  const d = monthDates(ym);
  const maxRev = Math.max(...hist.map((h) => h.revenue), 1);
  const topMax = Math.max(...s.perRoom.map((r) => r.nights), 1);
  const monthBookings = bookings.filter((b) => b.status === "confirmed" && datePart(b.start).startsWith(ym));
  const monthReceived = monthBookings.reduce((sum, b) => sum + receivedFor(b, payments), 0);
  const monthOutstanding = monthBookings.reduce((sum, b) => sum + (paymentSummary(b, payments).balance ?? 0), 0);
  const monthExpenses = expenses.filter((e) => e.date.startsWith(ym)).reduce((sum, e) => sum + e.amount, 0);
  const cancellations = cancellationMonthSummary(bookings, ym);
  const nav = "grid h-11 w-11 place-items-center rounded-lg border border-[#c9bfa6] bg-white hover:bg-[#faf6ea]";

  return (
    <div className="mx-auto max-w-3xl">
      <PageTitle title="Reports">
        <a
          href={`/admin/reports/export?m=${ym}`}
          className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-[#c9bfa6] bg-white px-4 text-sm font-semibold hover:bg-[#faf6ea]"
        >
          <Download size={16} aria-hidden /> Export CSV
        </a>
      </PageTitle>
      <div className="mb-5 flex items-center justify-between">
        <Link href={`/admin/reports?m=${shiftMonth(ym, -1)}`} aria-label="Previous month" className={nav}><ChevronLeft size={20} /></Link>
        <div className="text-center">
          <p className="text-xl font-semibold leading-none">{monthLabel(ym)}</p>
          <p className="mt-1 text-sm text-[#7c5a12]">{fatemiSpan(d[0], d[d.length - 1])}</p>
        </div>
        <Link href={`/admin/reports?m=${shiftMonth(ym, 1)}`} aria-label="Next month" className={nav}><ChevronRight size={20} /></Link>
      </div>

      <StatStrip>
        <Stat label="Earned" value={money(s.revenue)} hint="By check-in month" />
        <Stat label="Bookings" value={s.bookings} />
        <Stat label="Nights booked" value={s.nights} />
        <Stat label="Rooms filled" value={`${s.occupancy}%`} hint="Of all nights available" />
      </StatStrip>

      <section className="mt-4 grid grid-cols-3 overflow-hidden rounded-lg border border-[#d9d1bf] bg-[#fffdf7] max-md:grid-cols-1">
        <div className="p-4 md:p-5"><p className="text-[11px] font-semibold uppercase tracking-[0.11em] text-[#5f6459]">Received</p><p className="mt-1 text-2xl font-semibold tabular-nums">{money(monthReceived)}</p><p className="mt-1 text-xs text-[#5f6459]">For bookings checking in this month</p></div>
        <div className="border-[#e3dbc8] p-4 max-md:border-t md:border-l md:p-5"><p className="text-[11px] font-semibold uppercase tracking-[0.11em] text-[#5f6459]">Still to collect</p><p className="mt-1 text-2xl font-semibold tabular-nums">{money(monthOutstanding)}</p><p className="mt-1 text-xs text-[#5f6459]"><Link href="/admin/payments" className="underline underline-offset-2">Open Payments</Link></p></div>
        <div className="border-[#e3dbc8] p-4 max-md:border-t md:border-l md:p-5"><p className="text-[11px] font-semibold uppercase tracking-[0.11em] text-[#5f6459]">Expenses</p><p className="mt-1 text-2xl font-semibold tabular-nums">{money(monthExpenses)}</p><p className="mt-1 text-xs text-[#5f6459]"><Link href="/admin/expenses" className="underline underline-offset-2">Open Expenses</Link></p></div>
      </section>

      <section className={`${card} mt-6`} aria-label="Cancellations this month">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-base">Cancellations</h2>
          <Link href="/admin/payments" className="text-sm font-medium underline underline-offset-2">Open Payments</Link>
        </div>
        <p className="mt-1 text-sm text-[#5f6459]">
          {cancellations.count === 0
            ? "No bookings were cancelled this month. Cancelled room totals are never counted as earned above."
            : `${cancellations.count} booking${cancellations.count === 1 ? "" : "s"} cancelled this month. Cancelled room totals are not counted as earned above; only the charge kept is shown here.`}
        </p>
        <dl className="mt-4 grid grid-cols-2 gap-4 md:grid-cols-4">
          <div><dt className="text-[11px] font-semibold uppercase tracking-[0.11em] text-[#5f6459]">Charges kept</dt><dd className="mt-1 text-2xl font-semibold tabular-nums">{money(cancellations.chargesRetained)}</dd><dd className="mt-0.5 text-xs text-[#5f6459]">From cancellations this month</dd></div>
          <div><dt className="text-[11px] font-semibold uppercase tracking-[0.11em] text-[#5f6459]">Refunds paid</dt><dd className="mt-1 text-2xl font-semibold tabular-nums">{money(cancellations.refundsPaid)}</dd><dd className="mt-0.5 text-xs text-[#5f6459]">Paid out this month</dd></div>
          <div><dt className="text-[11px] font-semibold uppercase tracking-[0.11em] text-[#5f6459]">Refunds pending</dt><dd className={`mt-1 text-2xl font-semibold tabular-nums ${cancellations.refundsPending ? "text-[#8f3d31]" : ""}`}>{money(cancellations.refundsPending)}</dd><dd className="mt-0.5 text-xs text-[#5f6459]">Still to return to guests</dd></div>
          <div><dt className="text-[11px] font-semibold uppercase tracking-[0.11em] text-[#5f6459]">Still to collect</dt><dd className={`mt-1 text-2xl font-semibold tabular-nums ${cancellations.stillToCollect ? "text-[#8f3d31]" : ""}`}>{money(cancellations.stillToCollect)}</dd><dd className="mt-0.5 text-xs text-[#5f6459]">Charge above money received</dd></div>
        </dl>
      </section>

      <section className={`${card} mt-6`}>
        <h2 className="text-base">Top rooms</h2>
        {s.perRoom.every((r) => r.nights === 0) ? (
          <p className="mt-3 text-[#5f6459]">No confirmed bookings this month.</p>
        ) : (
          <ol className="mt-4 space-y-4">
            {s.perRoom.map((r, i) => (
              <li key={r.roomId}>
                <div className="mb-1 flex justify-between gap-3 text-sm">
                  <span className="font-medium">{i + 1}. {r.name}</span>
                  <span className="text-[#5f6459]">{r.nights} nights · {money(r.revenue)}</span>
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
          .map((b) => ({ b, balance: paymentSummary(b, payments).balance ?? 0 }))
          .filter((x) => x.balance > 0)
          .sort((a, b2) => a.b.start.localeCompare(b2.b.start));
        if (dues.length === 0) return null;
        return (
          <section className={`${card} mt-6`}>
            <h2 className="text-base">Balance still to collect</h2>
            <p className="mt-1 text-sm text-[#5f6459]">
              {money(dues.reduce((sum, x) => sum + x.balance, 0))} across {dues.length} upcoming{" "}
              {dues.length === 1 ? "booking" : "bookings"}.
            </p>
            <ul className="mt-4 divide-y divide-[#e3dbc8]">
              {dues.slice(0, 10).map(({ b, balance }) => (
                <li key={b.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                  <Link href={`/admin/bookings/${b.id}`} className="min-w-0 break-words font-medium underline-offset-2 hover:underline">
                    {b.name}
                  </Link>
                  <span className="text-[#5f6459]">{fmtDateLabel(b.start)}</span>
                  <span className="font-medium">{money(balance)}</span>
                </li>
              ))}
            </ul>
          </section>
        );
      })()}

      <section className={`${card} mt-6`}>
        <h2 className="text-base">Last 6 months</h2>
        <ul className="mt-4 space-y-4">
          {hist.map((h) => (
            <li key={h.ym}>
              <div className="mb-1 flex justify-between gap-3 text-sm">
                <Link href={`/admin/reports?m=${h.ym}`} className="font-medium underline-offset-2 hover:underline">{monthLabel(h.ym)}</Link>
                <span className="text-[#5f6459]">{money(h.revenue)} · {h.nights} nights</span>
              </div>
              <Bar value={h.revenue} max={maxRev}  />
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
