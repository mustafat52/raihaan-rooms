import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import ArchMark from "@/components/ArchMark";
import { fatemiLabel } from "@/lib/fatemi";
import type { BookingStatus } from "@/lib/types";

export const field =
  "w-full rounded-2xl border border-line bg-white/95 px-4 py-3.5 text-base shadow-[inset_0_1px_3px_rgb(10_23_41/0.05)] transition-[border-color,box-shadow] duration-150 placeholder:text-slate/55 hover:border-gold/50 focus:border-gold focus:outline-none focus:ring-4 focus:ring-brass/20 disabled:bg-sand-2 disabled:text-slate";
export const card =
  "rounded-[1.75rem] border border-line/80 bg-gradient-to-b from-white to-[#fdfbf6] p-5 shadow-card md:p-6";
export const btnDark =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-ink bg-gradient-to-b from-white/[0.16] via-white/[0.04] to-transparent px-6 font-semibold text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.14),0_8px_20px_-8px_rgb(11_22_40/0.55)] ring-1 ring-inset ring-white/10 transition duration-150 hover:bg-navy-2 hover:shadow-raised active:scale-[0.98] disabled:opacity-50 disabled:active:scale-100";
export const btnLight =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-line bg-white px-5 text-sm font-semibold text-ink shadow-card transition duration-150 hover:border-gold/45 hover:bg-sand-2/70 active:scale-[0.98] disabled:opacity-50 disabled:active:scale-100";

export function StatusBadge({ status }: { status: BookingStatus }) {
  const map = {
    pending: ["Request", "bg-amber-soft text-[#7a5a14] ring-brass/40", "bg-brass"],
    confirmed: ["Confirmed", "bg-palm-soft text-palm ring-palm/25", "bg-palm"],
    cancelled: ["Cancelled", "bg-sand text-slate ring-slate/25", "bg-slate/60"],
  } as const;
  const [label, cls, dot] = map[status];
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${cls}`}
    >
      <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${dot}`} aria-hidden />
      {label}
    </span>
  );
}

export function Hijri({ iso, className = "" }: { iso: string; className?: string }) {
  if (!iso) return null;
  return <span className={`text-gold ${className}`}>{fatemiLabel(iso)}</span>;
}

export function PageTitle({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="mb-7 flex items-end justify-between gap-3">
      <div className="min-w-0">
        <span className="mb-3 flex items-center gap-3" aria-hidden>
          <span className="gold-rule w-11" />
          <span className="eyebrow text-gold">Raihan Rooms</span>
        </span>
        <h1 className="text-5xl text-ink md:text-6xl">{title}</h1>
      </div>
      {children && <div className="flex shrink-0 items-center gap-3 pb-0.5">{children}</div>}
    </div>
  );
}

/** A cell in a joined stat strip: figures sit on one panel, split by hairlines, instead of four separate cards. */
export function Stat({
  label,
  value,
  hint,
  href,
  tone = "plain",
  icon: Icon,
}: {
  label: string;
  value: React.ReactNode;
  hint?: string;
  href?: string;
  tone?: "plain" | "alert";
  icon?: LucideIcon;
}) {
  const alert = tone === "alert";
  const body = (
    <>
      <div className="flex items-start justify-between gap-3">
        <p
          className={`pt-1 text-[11px] font-semibold uppercase tracking-[0.11em] ${
            alert ? "text-rust" : "text-slate"
          }`}
        >
          {label}
        </p>
        {Icon && (
          <span
            className={`arch-sm grid h-9 w-9 shrink-0 place-items-center ring-1 ring-inset ${
              alert
                ? "bg-rust-soft text-rust ring-rust/20"
                : "bg-amber-soft/80 text-gold ring-brass/30"
            }`}
            aria-hidden
          >
            <Icon size={17} strokeWidth={2.1} />
          </span>
        )}
      </div>
      <p
        className={`mt-2 font-display text-4xl leading-none tabular-nums md:text-[2.6rem] ${
          alert ? "text-rust" : "text-ink"
        }`}
      >
        {value}
      </p>
      {hint && (
        <p className={`mt-2 text-xs leading-relaxed ${alert ? "text-rust" : "text-slate"}`}>
          {hint}
        </p>
      )}
    </>
  );
  const cls = `block p-4 md:p-5 ${alert ? "bg-gradient-to-b from-rust-soft/70 to-rust-soft/40" : ""}`;
  return href ? (
    <Link
      href={href}
      className={`${cls} transition-colors duration-150 hover:bg-sand-2/70 active:bg-sand-2 focus-visible:[outline-offset:-2px]`}
    >
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}

export function StatStrip({ children, cols = 4 }: { children: React.ReactNode; cols?: 2 | 4 }) {
  return (
    <div
      className={`grid overflow-hidden rounded-3xl border border-line/80 bg-gradient-to-b from-white to-[#fdfbf6] shadow-card [&>*]:border-line/70 max-md:grid-cols-2 max-md:[&>*:nth-child(n+3)]:border-t max-md:[&>*:nth-child(odd)]:border-r md:divide-x md:divide-line/70 ${
        cols === 4 ? "md:grid-cols-4" : "md:grid-cols-2"
      }`}
    >
      {children}
    </div>
  );
}

export function Bar({ value, max, tone = "palm" }: { value: number; max: number; tone?: "palm" | "gold" }) {
  const pct = max > 0 ? Math.max(2, Math.round((value / max) * 100)) : 0;
  return (
    <div
      className="h-2.5 overflow-hidden rounded-full bg-sand-2 shadow-[inset_0_1px_2px_rgb(18_33_59/0.08)] ring-1 ring-inset ring-ink/[0.04]"
      role="presentation"
    >
      <div
        className={`h-full rounded-full bg-gradient-to-r transition-[width] duration-500 ease-out ${
          tone === "gold" ? "from-brass to-gold" : "from-[#577d5c] to-palm"
        }`}
        style={{ width: `${value > 0 ? pct : 0}%` }}
      />
    </div>
  );
}

/** Quiet placeholder for a list with nothing in it yet, under the arch mark. */
export function EmptyState({
  text,
  title,
  children,
}: {
  text: string;
  title?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="rounded-[2rem] border border-dashed border-gold/45 bg-gradient-to-b from-amber-soft/45 via-white/75 to-white/40 px-6 py-12 text-center shadow-card">
      <div className="navy-panel arch mx-auto grid h-16 w-12 place-items-center shadow-raised ring-1 ring-inset ring-brass/30">
        <ArchMark className="mt-2 h-9 w-7 text-brass" />
      </div>
      {title && <p className="mt-5 font-display text-2xl text-ink">{title}</p>}
      <p
        className={`mx-auto max-w-sm text-[15px] leading-relaxed text-slate ${title ? "mt-1.5" : "mt-5"}`}
      >
        {text}
      </p>
      {children && <div className="mt-6 flex flex-wrap items-center justify-center gap-3">{children}</div>}
    </div>
  );
}
