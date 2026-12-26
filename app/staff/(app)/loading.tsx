export default function Loading() {
  return (
    <div role="status" aria-label="Loading" className="space-y-4">
      <div className="border-b border-[#d9d1bf] pb-4" aria-hidden>
        <div className="h-7 w-44 rounded bg-[#e3dbc8]" />
        <div className="mt-2 h-4 w-64 max-w-full rounded bg-[#e9e2d2]" />
      </div>
      <div className="overflow-hidden rounded-lg border border-[#d9d1bf] bg-[#fffdf7]" aria-hidden>
        {[0, 1, 2, 3, 4].map((i) => (
          <div key={i} className="flex items-center gap-4 border-b border-[#e3dbc8] px-4 py-4 last:border-b-0">
            <div className="h-10 w-14 shrink-0 rounded bg-[#e3dbc8]" />
            <div className="min-w-0 flex-1">
              <div className="h-4 w-1/3 rounded bg-[#e3dbc8]" />
              <div className="mt-2 h-3.5 w-2/3 rounded bg-[#e9e2d2]" />
            </div>
            <div className="h-4 w-16 shrink-0 rounded bg-[#e9e2d2]" />
          </div>
        ))}
      </div>
    </div>
  );
}
