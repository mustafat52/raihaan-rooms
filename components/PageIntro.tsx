export default function PageIntro({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="navy-panel relative overflow-hidden">
      <div className="pointer-events-none absolute -right-24 -top-32 hidden h-80 w-80 rounded-full bg-brass/20 blur-3xl md:block" aria-hidden />
      <div className="relative mx-auto max-w-7xl px-5 pb-10 pt-10 md:px-8 md:pb-24 md:pt-24">
        <p className="flex items-center gap-3 text-brass">
          <span className="gold-rule w-12" aria-hidden />
          <span className="eyebrow">Raihan Rooms · Begampura</span>
        </p>
        <h1 className="mt-4 max-w-4xl text-[2.75rem] leading-[1.02] md:mt-6 md:text-8xl md:leading-[0.98]">{title}</h1>
        {children && <p className="mt-4 max-w-2xl text-base leading-relaxed text-white/82 md:mt-6 md:text-lg">{children}</p>}
      </div>
      <div className="pointer-events-none absolute -bottom-px right-6 hidden items-end gap-3 opacity-80 md:flex lg:right-[max(2rem,calc((100vw-80rem)/2+2rem))]" aria-hidden>
        {[7, 10, 7].map((h, i) => (
          <div key={i} className="arch border border-b-0 border-brass/50" style={{ width: `${h * 0.55}rem`, height: `${h}rem` }} />
        ))}
      </div>
    </div>
  );
}
