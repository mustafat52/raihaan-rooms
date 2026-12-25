/** Grey placeholder blocks shown while a page loads, so a tap responds at once. */
export function Bar({ className = "" }: { className?: string }) {
  return <div className={`animate-pulse rounded-xl bg-sand ${className}`} />;
}

export function ListSkeleton({ rows = 5, title = true }: { rows?: number; title?: boolean }) {
  return (
    <div role="status" aria-label="Loading" className="space-y-3">
      {title && <Bar className="mb-5 h-9 w-40" />}
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="rounded-3xl border border-line bg-white p-4">
          <Bar className="h-5 w-1/2" />
          <Bar className="mt-3 h-4 w-3/4" />
          <Bar className="mt-3 h-4 w-1/3" />
        </div>
      ))}
    </div>
  );
}
