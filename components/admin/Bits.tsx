import Link from "next/link";
import { fatemiLabel } from "@/lib/fatemi";
import type { BookingStatus } from "@/lib/types";

export const field = "w-full rounded-xl border border-line bg-white px-3.5 py-3 text-base";
export const card = "rounded-2xl border border-line bg-white p-5";
export const btnDark =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-ink px-6 font-semibold text-white transition-colors hover:bg-navy-2 disabled:opacity-50";
export const btnLight =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-line bg-white px-5 text-sm font-medium transition-colors hover:bg-sand-2 disabled:opacity-50";

export function StatusBadge({ status }: { status: BookingStatus }) {
  const map = {
    pending: ["Request", "bg-amber-soft text-[#7a5a14]"],
    confirmed: ["Confirmed", "bg-palm-soft text-palm"],
    cancelled: ["Cancelled", "bg-sand text-slate"],
  } as const;
  const [label, cls] = map[status];
  return <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ${cls}`}>{label}</span>;
}

export function Hijri({ iso, className = "" }: { iso: string; className?: string }) {
  if (!iso) return null;
  return <span className={`text-gold ${className}`}>{fatemiLabel(iso)}</span>;
}

export function PageTitle({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="mb-6 flex items-end justify-between gap-3">
      <h1 className="text-4xl md:text-5xl">{title}</h1>
      {children}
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
}: {
  label: string;
  value: React.ReactNode;
  hint?: string;
  href?: string;
  tone?: "plain" | "alert";
}) {
  const body = (
    <>
      <p className="text-sm text-slate">{label}</p>
      <p className={`mt-1 font-display text-4xl leading-none ${tone === "alert" ? "text-rust" : "text-ink"}`}>{value}</p>
      {hint && <p className={`mt-1.5 text-xs ${tone === "alert" ? "text-rust" : "text-slate"}`}>{hint}</p>}
    </>
  );
  const cls = `block p-4 md:p-5 ${tone === "alert" ? "bg-rust-soft/60" : ""}`;
  return href ? (
    <Link href={href} className={`${cls} hover:bg-sand-2`}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}

export function StatStrip({ children, cols = 4 }: { children: React.ReactNode; cols?: 2 | 4 }) {
  return (
    <div
      className={`grid overflow-hidden rounded-2xl border border-line bg-white [&>*]:border-line max-md:grid-cols-2 max-md:[&>*:nth-child(n+3)]:border-t max-md:[&>*:nth-child(odd)]:border-r md:divide-x md:divide-line ${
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
    <div className="h-2.5 overflow-hidden rounded-full bg-sand-2" role="presentation">
      <div className={`h-full rounded-full ${tone === "gold" ? "bg-gold" : "bg-palm"}`} style={{ width: `${value > 0 ? pct : 0}%` }} />
    </div>
  );
}
