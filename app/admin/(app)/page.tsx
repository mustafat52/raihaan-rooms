import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  BedDouble,
  CalendarRange,
  Clock3,
  Crown,
  DoorOpen,
  Inbox,
  Lock,
  LogIn,
  LogOut,
  Plus,
  Sparkles,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { getBlocksEndingFrom, getBookings, getBookingsEndingFrom, getPayments, getRoomStatuses, getRooms } from "@/lib/data";
import { dayStatus } from "@/lib/availability";
import { fatemiLabel, festivalOn } from "@/lib/fatemi";
import { addDays, datePart, fmtDate, money, nowIST } from "@/lib/time";
import { monthStats, roomStats } from "@/lib/stats";
import { paymentSummary, receivedFor } from "@/lib/payments";
import { Bar, EmptyState, Stat, StatStrip, card } from "@/components/admin/Bits";
import BookingRow from "@/components/admin/BookingRow";
import InstallCard from "@/components/admin/InstallCard";

export const metadata: Metadata = { title: "Today" };

/** Section heading with a brass tick and, where there is one, a count pill. */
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
    <div className="mb-3 flex items-center justify-between gap-3">
      <div className="flex min-w-0 items-center gap-2.5">
        <span className="h-7 w-1 shrink-0 rounded-full bg-brass" aria-hidden />
        <h2 id={id} className="truncate text-3xl">
          {title}
        </h2>
        {count !== undefined && (
          <span className="shrink-0 rounded-full border border-brass/50 bg-amber-soft px-2.5 py-0.5 text-xs font-semibold text-gold">
            {count}
          </span>
        )}
      </div>
      {children}
    </div>
  );
}

type RoomTone = {
  pill: string;
  dot: string;
  icon: LucideIcon;
  label: string;
};

const ROOM_TONES: Record<string, RoomTone> = {
  occupied: { pill: "bg-palm text-white", dot: "bg-white", icon: BedDouble, label: "Occupied" },
  arriving: { pill: "bg-brass text-ink", dot: "bg-ink", icon: LogIn, label: "Arriving today" },
  leaving: { pill: "bg-ink text-white", dot: "bg-brass", icon: LogOut, label: "Leaving today" },
  free: { pill: "border border-palm/40 bg-white/95 text-palm", dot: "bg-palm", icon: DoorOpen, label: "Free tonight" },
  locked: { pill: "bg-ink/85 text-white", dot: "bg-brass", icon: Lock, label: "Locked" },
  cleaning: { pill: "border border-brass/70 bg-amber-soft text-[#7a5a14]", dot: "bg-brass", icon: Sparkles, label: "Needs cleaning" },
  partial: { pill: "bg-navy-2 text-white", dot: "bg-brass", icon: Clock3, label: "Part of today" },
};

const LEGEND: { tone: RoomTone; dot: string }[] = [
  { tone: ROOM_TONES.occupied, dot: "bg-palm" },
  { tone: ROOM_TONES.arriving, dot: "bg-brass" },
  { tone: ROOM_TONES.leaving, dot: "bg-ink" },
  { tone: ROOM_TONES.free, dot: "border border-palm/60 bg-white" },
  { tone: ROOM_TONES.locked, dot: "bg-slate" },
  { tone: ROOM_TONES.cleaning, dot: "bg-[#c98f1f]" },
  { tone: ROOM_TONES.partial, dot: "bg-navy-2" },
];

export default async function TodayPage() {
  const now = nowIST();
  const today = now.date;
  // Dashboard only needs recent + upcoming bookings (90 days for top rooms,
  // plus every still-pending request), not the whole history.
  const [rooms, recent, pending, blocks, roomStatuses, payments] = await Promise.all([
    getRooms(),
    getBookingsEndingFrom(addDays(today, -90)),
    getBookings([{ field: "status", eq: "pending" }]),
    getBlocksEndingFrom(today),
    getRoomStatuses(),
    getPayments(),
  ]);
  const bookings = [...new Map([...recent, ...pending].map((b) => [b.id, b])).values()];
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
  const freeTonight = active.length - busy;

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
  const festival = festivalOn(today);
  const greeting = now.hour < 12 ? "Good morning" : now.hour < 17 ? "Good afternoon" : "Good evening";

  const chips: { icon: LucideIcon; text: string }[] = [
    { icon: BedDouble, text: `${busy} of ${active.length} rooms in use` },
    { icon: DoorOpen, text: `${freeTonight} free tonight` },
    ...(requests.length
      ? [{ icon: Inbox, text: `${requests.length} ${requests.length === 1 ? "request" : "requests"} waiting` }]
      : []),
    ...(dues.length ? [{ icon: Wallet, text: `${money(duesTotal)} balance due` }] : []),
  ];

  return (
    <div>
      <div className="navy-panel relative mb-4 overflow-hidden rounded-3xl p-5 text-white shadow-raised md:p-7">
        <div
          className="pointer-events-none absolute -right-16 -top-24 h-64 w-64 rounded-full bg-brass/20 blur-3xl"
          aria-hidden
        />
        <div className="relative z-10 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm font-medium uppercase tracking-[0.14em] text-white/70">{greeting}</p>
            <h1 className="mt-1.5 text-3xl md:text-5xl">{fmtDate(today, "long")}</h1>
            <p className="mt-2 text-lg text-brass">{fatemiLabel(today)}</p>
            {festival && (
              <p className="mt-2 inline-block rounded-full bg-brass px-3 py-1 text-xs font-semibold text-ink shadow-card">
                {festival}
              </p>
            )}
          </div>
          <Link
            href="/admin/bookings/new"
            className="inline-flex min-h-11 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-gradient-to-b from-[#e7b85c] to-brass px-4 text-sm font-semibold text-ink shadow-raised transition hover:-translate-y-px hover:brightness-105 active:translate-y-0 active:scale-[0.97] md:px-6"
          >
            <Plus size={18} aria-hidden /> New<span className="hidden md:inline"> booking</span>
          </Link>
        </div>
        <ul className="relative z-10 mt-5 flex flex-wrap gap-2" aria-label="Tonight at a glance">
          {chips.map(({ icon: Icon, text }) => (
            <li
              key={text}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-sm font-medium text-white backdrop-blur-sm"
            >
              <Icon size={15} className="shrink-0 text-brass" aria-hidden />
              {text}
            </li>
          ))}
        </ul>
        <div className="pointer-events-none absolute -bottom-px right-4 flex items-end gap-2 opacity-60" aria-hidden>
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
          icon={Inbox}
        />
        <Stat
          label="Arriving today"
          value={arriving.length}
          hint={arriving.length ? "Check-ins due today" : "No check-ins today"}
          href="/admin/bookings?f=upcoming"
          icon={LogIn}
        />
        <Stat
          label="Leaving today"
          value={leaving.length}
          hint={leaving.length ? "Check-outs due today" : "No check-outs today"}
          href="/admin/bookings?f=inhouse"
          icon={LogOut}
        />
        <Stat
          label="Rooms in use tonight"
          value={`${busy} of ${active.length}`}
          hint={`${freeTonight} free tonight`}
          href="/admin/calendar"
          icon={BedDouble}
        />
      </StatStrip>

      <section className="mt-8" aria-labelledby="rooms-tonight">
        <SectionHead id="rooms-tonight" title="Rooms tonight" count={active.length}>
          <Link href="/admin/calendar" className="shrink-0 text-sm font-medium underline decoration-brass decoration-2 underline-offset-4">
            Open calendar
          </Link>
        </SectionHead>
        <ul className="mb-3 flex flex-wrap gap-x-3.5 gap-y-1.5 text-xs text-slate" aria-label="Room status legend">
          {LEGEND.map(({ tone, dot }) => (
            <li key={tone.label} className="inline-flex items-center gap-1.5">
              <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${dot}`} aria-hidden />
              {tone.label}
            </li>
          ))}
        </ul>
        <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
          {active.map((r) => {
            const st = dayStatus(r.id, today, bookings, blocks);
            const cleaning = roomStatuses.get(r.id)?.status === "needs-cleaning";
            const arrivingHere = arriving.find((b) => b.rooms.some((x) => x.roomId === r.id));
            const leavingHere = leaving.find((b) => b.rooms.some((x) => x.roomId === r.id));
            const tone =
              st.kind === "blocked" ? ROOM_TONES.locked
              : arrivingHere ? ROOM_TONES.arriving
              : leavingHere ? ROOM_TONES.leaving
              : st.kind === "booked" ? ROOM_TONES.occupied
              : cleaning ? ROOM_TONES.cleaning
              : st.kind === "partial" ? ROOM_TONES.partial
              : ROOM_TONES.free;
            const secondary =
              st.kind === "booked" ? st.booking.name
              : arrivingHere ? arrivingHere.name
              : leavingHere ? leavingHere.name
              : st.kind === "blocked" ? st.block.reason || "No reason given"
              : cleaning ? "Awaiting clean"
              : st.kind === "partial" ? "Busy part of today"
              : r.typeLabel;
            const cardTone =
              st.kind === "booked" ? "border-palm/40 bg-palm-soft/50"
              : st.kind === "blocked" ? "border-line bg-sand-2"
              : cleaning ? "border-brass/60 bg-amber-soft/60"
              : "border-line bg-white";
            const href =
              st.kind === "booked" ? `/admin/bookings/${st.booking.id}`
              : `/admin/bookings/new?date=${today}&room=${r.id}`;
            const ToneIcon = tone.icon;
            return (
              <li key={r.id}>
                <Link
                  href={href}
                  className={`block rounded-3xl border p-2.5 shadow-card transition hover:-translate-y-0.5 hover:shadow-raised active:translate-y-0 active:scale-[0.98] ${cardTone}`}
                >
                  <span className="relative block h-20 overflow-hidden rounded-t-[1.75rem] rounded-b-xl bg-sand-2 sm:h-24">
                    {r.images[0] ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={r.images[0]}
                        alt=""
                        loading="lazy"
                        decoding="async"
                        width={320}
                        height={192}
                        className="absolute inset-0 h-full w-full object-cover"
                      />
                    ) : (
                      <span className="absolute inset-0 grid place-items-center bg-gradient-to-b from-amber-soft to-sand-2" aria-hidden>
                        <span className="arch grid h-14 w-10 place-items-center border border-b-0 border-brass/70 text-gold">
                          <BedDouble size={18} aria-hidden />
                        </span>
                      </span>
                    )}
                    <span
                      className={`absolute bottom-1.5 left-1.5 inline-flex max-w-[calc(100%-0.75rem)] items-center gap-1.5 rounded-full px-2 py-1 text-[11px] font-semibold leading-none shadow-card ${tone.pill}`}
                    >
                      <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${tone.dot}`} aria-hidden />
                      <ToneIcon size={12} className="shrink-0" aria-hidden />
                      <span className="truncate">{tone.label}</span>
                    </span>
                  </span>
                  <span className="block px-1 pb-1 pt-2.5">
                    <span className="block truncate font-semibold leading-tight">{r.name}</span>
                    <span className="mt-0.5 block truncate text-sm text-slate">{secondary}</span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
        {dues.length > 0 && (
          <div className="mt-3 flex items-center gap-3 rounded-3xl border border-brass/60 bg-gradient-to-r from-amber-soft via-[#f8eed3] to-white px-4 py-3 shadow-card">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-brass text-ink shadow-card" aria-hidden>
              <Wallet size={20} aria-hidden />
            </span>
            <p className="min-w-0 flex-1 text-sm">
              <span className="font-semibold">{money(duesTotal)} balance due</span> across {dues.length}{" "}
              upcoming {dues.length === 1 ? "booking" : "bookings"} — next: {dues[0].b.name},{" "}
              {fmtDate(datePart(dues[0].b.start), "day")} ({money(dues[0].balance)}).
            </p>
            <Link
              href={`/admin/bookings/${dues[0].b.id}`}
              className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-full bg-ink px-4 text-sm font-semibold text-white shadow-card transition hover:-translate-y-px hover:bg-navy-2 active:translate-y-0 active:scale-[0.97]"
            >
              Open <ArrowRight size={15} aria-hidden />
            </Link>
          </div>
        )}
      </section>

      {requests.length > 0 && (
        <section className="mt-8">
          <SectionHead title="Needs your reply" count={requests.length} />
          <div className="space-y-2.5">
            {requests.slice(0, 5).map((b) => (
              <BookingRow key={b.id} booking={b} roomNames={names(b)} reply received={receivedFor(b, payments)} />
            ))}
          </div>
          {requests.length > 5 && (
            <Link href="/admin/bookings?f=requests" className="mt-3 inline-block text-sm font-medium underline decoration-brass decoration-2 underline-offset-4">
              See all {requests.length} requests
            </Link>
          )}
        </section>
      )}

      {(arriving.length > 0 || leaving.length > 0) && (
        <section className="mt-8">
          <SectionHead title="Today" count={arriving.length + leaving.length} />
          <div className="space-y-2.5">
            {arriving.map((b) => (
              <div key={`a${b.id}`}>
                <p className="mb-1 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-palm">
                  <LogIn size={13} aria-hidden /> Arriving
                </p>
                <BookingRow booking={b} roomNames={names(b)} reply received={receivedFor(b, payments)} />
              </div>
            ))}
            {leaving.map((b) => (
              <div key={`l${b.id}`}>
                <p className="mb-1 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate">
                  <LogOut size={13} aria-hidden /> Leaving
                </p>
                <BookingRow booking={b} roomNames={names(b)} />
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="mt-8">
        <SectionHead title="Coming up this week" count={soon.length} />
        {soon.length === 0 ? (
          <EmptyState title="A quiet week ahead" text="No confirmed arrivals in the next 7 days." />
        ) : (
          <div className="space-y-2.5">
            {soon.map((b) => (
              <BookingRow key={b.id} booking={b} roomNames={names(b)} />
            ))}
          </div>
        )}
      </section>

      <section className="mt-8 grid gap-3 md:grid-cols-2">
        <div className={`${card} shadow-card`}>
          <div className="flex items-center gap-3">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-amber-soft text-gold" aria-hidden>
              <CalendarRange size={20} aria-hidden />
            </span>
            <h2 className="text-3xl">This month</h2>
          </div>
          <dl className="mt-5 grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-3">
            <div className="col-span-2 sm:col-span-1">
              <dt className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate">Earned</dt>
              <dd className="mt-1 font-display text-4xl leading-none">{money(month.revenue)}</dd>
            </div>
            <div>
              <dt className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate">Nights booked</dt>
              <dd className="mt-1 font-display text-4xl leading-none">{month.nights}</dd>
            </div>
            <div>
              <dt className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate">Rooms filled</dt>
              <dd className="mt-1 font-display text-4xl leading-none">
                {month.occupancy}
                <span className="text-2xl text-slate">%</span>
              </dd>
            </div>
          </dl>
          <div className="mt-4">
            <Bar value={month.occupancy} max={100} tone="gold" />
          </div>
          <Link
            href="/admin/reports"
            className="mt-4 inline-flex min-h-11 items-center gap-1.5 text-sm font-medium underline decoration-brass decoration-2 underline-offset-4"
          >
            Open reports <ArrowRight size={15} aria-hidden />
          </Link>
        </div>

        <div className={`${card} shadow-card`}>
          <div className="flex items-center gap-3">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-amber-soft text-gold" aria-hidden>
              <Crown size={20} aria-hidden />
            </span>
            <div>
              <h2 className="text-3xl">Top rooms</h2>
              <p className="text-xs text-slate">Nights booked in the last 90 days</p>
            </div>
          </div>
          {top.length === 0 ? (
            <p className="mt-4 text-slate">No confirmed bookings yet.</p>
          ) : (
            <ul className="mt-5 space-y-3.5">
              {top.map((r, i) => (
                <li key={r.roomId}>
                  <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
                    <span className="flex min-w-0 items-center gap-2 font-medium">
                      <span
                        className={`grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs font-semibold ${
                          i === 0 ? "bg-brass text-ink" : "bg-sand-2 text-slate"
                        }`}
                        aria-hidden
                      >
                        {i + 1}
                      </span>
                      <span className="truncate">{r.name}</span>
                    </span>
                    <span className="shrink-0 text-slate">
                      <span className="font-display text-lg text-ink">{r.nights}</span> nights
                    </span>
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
