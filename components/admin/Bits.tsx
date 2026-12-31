import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { fatemiLabel } from "@/lib/fatemi";
import type { BookingStatus } from "@/lib/types";

export const field =
  "min-h-11 w-full rounded-lg border border-[#c9bfa6] bg-white px-3 py-2.5 text-base text-[#22251f] transition-[border-color,box-shadow] duration-150 placeholder:text-[#7a7e72] hover:border-[#a99c7d] focus:border-[#3d5c40] focus:outline-none focus:ring-2 focus:ring-[#3d5c40]/25 disabled:bg-[#eee8d9] disabled:text-[#6b6f64]";
export const card = "rounded-lg border border-[#d9d1bf] bg-[#fffdf7] p-4 md:p-5";
export const btnDark =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-[#22251f] bg-[#22251f] px-4 text-sm font-semibold text-white transition duration-150 hover:bg-[#34382f] active:bg-[#171a15] disabled:cursor-not-allowed disabled:opacity-50";
export const btnLight =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-[#c9bfa6] bg-white px-4 text-sm font-semibold text-[#22251f] transition duration-150 hover:border-[#a99c7d] hover:bg-[#faf6ea] active:bg-[#f1ead9] disabled:cursor-not-allowed disabled:opacity-50";

/** Marks requests that came through the elderly simple form (/easy-booking). */
export function SimpleFormBadge() {
  return (
    <span className="inline-flex shrink-0 items-center rounded-full border border-[#7c5a12]/50 bg-[#fbf3df] px-2 py-0.5 text-xs font-bold text-[#7c5a12]">
      Simple form
    </span>
  );
}

export function StatusBadge({ status }: { status: BookingStatus }) {
  const map = {
    pending: ["Request", "text-[#7c5a12]"],
    confirmed: ["Confirmed", "text-[#3d5c40]"],
    cancelled: ["Cancelled", "text-[#6b6f64]"],
  } as const;
  const [label, cls] = map[status];
  return <span className={`ops-status shrink-0 ${cls}`}>{label}</span>;
}

export function Hijri({ iso, className = "" }: { iso: string; className?: string }) {
  if (!iso) return null;
  return <span className={`text-[#7c5a12] ${className}`}>{fatemiLabel(iso)}</span>;
}

export function PageTitle({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-[#d9d1bf] pb-4">
      <h1 className="text-[1.65rem] leading-tight text-[#22251f] md:text-3xl">{title}</h1>
      {children && <div className="flex shrink-0 items-center gap-2">{children}</div>}
    </div>
  );
}

/** One figure in a plain ledger strip — label, number, note. No icon medallions. */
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
  icon?: LucideIcon;
}) {
  const alert = tone === "alert";
  const body = (
    <>
      <p className={`text-[11px] font-bold uppercase tracking-[0.09em] ${alert ? "text-[#8f3d31]" : "text-[#5f6459]"}`}>
        {label}
      </p>
      <p className={`mt-1 text-[1.7rem] font-semibold leading-none tabular-nums ${alert ? "text-[#8f3d31]" : "text-[#22251f]"}`}>
        {value}
      </p>
      {hint && <p className={`mt-1.5 text-xs leading-snug ${alert ? "text-[#8f3d31]" : "text-[#5f6459]"}`}>{hint}</p>}
    </>
  );
  const cls = `block px-4 py-3.5 ${alert ? "bg-[#f7e9e4]" : ""}`;
  return href ? (
    <Link href={href} className={`${cls} transition-colors hover:bg-[#faf6ea] focus-visible:[outline-offset:-2px]`}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}

export function StatStrip({ children, cols = 4 }: { children: React.ReactNode; cols?: 2 | 4 }) {
  return (
    <div
      className={`grid overflow-hidden rounded-lg border border-[#d9d1bf] bg-[#fffdf7] [&>*]:border-[#d9d1bf] max-md:grid-cols-2 max-md:[&>*:nth-child(n+3)]:border-t max-md:[&>*:nth-child(odd)]:border-r md:divide-x md:divide-[#d9d1bf] ${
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
    <div className="h-1.5 overflow-hidden rounded-sm bg-[#e7dfcb]" role="presentation">
      <div
        className={`h-full rounded-sm transition-[width] duration-500 ease-out ${tone === "gold" ? "bg-[#8a641c]" : "bg-[#3d5c40]"}`}
        style={{ width: `${value > 0 ? pct : 0}%` }}
      />
    </div>
  );
}

/** Plain empty state: what is missing, and the next useful action. */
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
    <div className="rounded-lg border border-dashed border-[#b9ae94] bg-[#fffdf7] px-5 py-8 text-left">
      {title && <p className="text-base font-semibold text-[#22251f]">{title}</p>}
      <p className={`max-w-md text-sm leading-relaxed text-[#5f6459] ${title ? "mt-1" : ""}`}>{text}</p>
      {children && <div className="mt-4 flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}
