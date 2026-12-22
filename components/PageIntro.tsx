export default function PageIntro({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="relative overflow-hidden border-b border-line">
      <div className="mx-auto max-w-6xl px-5 pb-12 pt-12 md:pb-16 md:pt-20">
        <h1 className="max-w-3xl text-5xl md:text-7xl">{title}</h1>
        {children && <p className="mt-5 max-w-xl text-lg leading-relaxed text-slate">{children}</p>}
      </div>
      {/* Three nested arches, echoing the doorway motif. */}
      <div className="pointer-events-none absolute -bottom-px right-6 hidden items-end gap-3 md:flex lg:right-[max(1.5rem,calc((100vw-72rem)/2+1.25rem))]" aria-hidden>
        {[7, 10, 7].map((h, i) => (
          <div key={i} className="arch border border-b-0 border-brass/60" style={{ width: `${h * 0.55}rem`, height: `${h}rem` }} />
        ))}
      </div>
    </div>
  );
}
