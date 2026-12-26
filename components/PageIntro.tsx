export default function PageIntro({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="navy-panel relative overflow-hidden">
      <div className="pointer-events-none absolute -right-24 -top-32 h-80 w-80 rounded-full bg-brass/20 blur-3xl" aria-hidden />
      <div className="relative mx-auto max-w-7xl px-5 pb-16 pt-14 md:px-8 md:pb-24 md:pt-24">
        <p className="flex items-center gap-3 text-brass">
          <span className="gold-rule w-12" aria-hidden />
          <span className="eyebrow">Raihan Rooms · Begampura</span>
        </p>
        <h1 className="mt-6 max-w-4xl text-6xl leading-[0.98] md:text-8xl">{title}</h1>
        {children && <p className="mt-6 max-w-2xl text-lg leading-relaxed text-white/78">{children}</p>}
      </div>
      <div className="pointer-events-none absolute -bottom-px right-6 hidden items-end gap-3 opacity-80 md:flex lg:right-[max(2rem,calc((100vw-80rem)/2+2rem))]" aria-hidden>
        {[7, 10, 7].map((h, i) => (
          <div key={i} className="arch border border-b-0 border-brass/50" style={{ width: `${h * 0.55}rem`, height: `${h}rem` }} />
        ))}
      </div>
    </div>
  );
}
