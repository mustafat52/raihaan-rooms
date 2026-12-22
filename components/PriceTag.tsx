import type { PriceSummary } from "@/lib/public-pricing";

const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;

/** The usual nightly price, with a note when some dates cost more. */
export default function PriceTag({ summary, large = false }: { summary: PriceSummary; large?: boolean }) {
  if (summary.base === null && summary.low === null) return <span className="text-sm text-slate">Rate on request</span>;
  const base = summary.base ?? summary.low!;
  const high = summary.high ?? base;
  return (
    <span className="block">
      <span className={`font-display ${large ? "text-4xl" : "text-2xl"}`}>{inr(base)}</span>
      <span className="text-sm text-slate"> a night</span>
      {high > base && <span className="mt-0.5 block text-xs text-gold">Up to {inr(high)} on weekends and festivals</span>}
    </span>
  );
}
