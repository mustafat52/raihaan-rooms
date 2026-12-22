// The Raihan mark: a mehrab arch with a brass lamp inside it.
export default function ArchMark({ className = "h-8 w-6" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 32" className={className} aria-hidden fill="none">
      <path d="M1.5 31V12C1.5 5.6 6.2 1.5 12 1.5S22.5 5.6 22.5 12v19Z" stroke="currentColor" strokeWidth="1.6" />
      <path d="M6.5 31V13c0-3.7 2.3-6 5.5-6s5.5 2.3 5.5 6v18" stroke="currentColor" strokeOpacity=".45" strokeWidth="1.2" />
      <circle cx="12" cy="22" r="2" fill="#d9a441" />
    </svg>
  );
}
