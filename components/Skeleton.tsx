/** Shimmering placeholder blocks shown while a page loads, so a tap responds at once. */
export function Bar({ className = "" }: { className?: string }) {
  return <div className={`shimmer rounded-xl ${className}`} aria-hidden />;
}

export function ListSkeleton({ rows = 5, title = true }: { rows?: number; title?: boolean }) {
  return (
    <div role="status" aria-label="Loading" className="space-y-3">
      {title && (
        <div className="mb-7 flex items-center gap-4" aria-hidden>
          <Bar className="arch h-14 w-11 shrink-0" />
          <div className="min-w-0 flex-1">
            <div className="h-[3px] w-11 rounded-full bg-brass/45" />
            <Bar className="mt-3 h-9 w-44 max-w-full rounded-2xl" />
            <Bar className="mt-2.5 h-4 w-28 max-w-full" />
          </div>
        </div>
      )}
      {Array.from({ length: rows }, (_, i) => (
        <div
          key={i}
          className="rounded-3xl border border-line/80 bg-gradient-to-b from-white to-[#fdfbf6] p-5 shadow-card"
          aria-hidden
        >
          <div className="flex items-start justify-between gap-4">
            <Bar className="h-5 w-1/3" />
            <Bar className="h-6 w-20 shrink-0 rounded-full" />
          </div>
          <Bar className="mt-3.5 h-4 w-3/4" />
          <Bar className="mt-2.5 h-4 w-1/3" />
        </div>
      ))}
    </div>
  );
}
