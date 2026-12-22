"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

/** Photos arrive in mixed shapes, so each one sits whole on a blurred copy of itself and nothing is cropped. */
function Frame({ src, alt, eager = false }: { src: string; alt: string; eager?: boolean }) {
  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt="" aria-hidden loading="lazy" className="absolute inset-0 h-full w-full scale-125 object-cover opacity-70 blur-2xl" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={alt} loading={eager ? "eager" : "lazy"} decoding="async" className="relative h-full w-full object-contain" />
    </>
  );
}

export default function RoomGallery({ images, name }: { images: string[]; name: string }) {
  const [i, setI] = useState(0);
  const n = images.length;
  const go = useCallback((d: number) => setI((v) => (v + d + n) % n), [n]);
  const thumbs = useRef<HTMLDivElement>(null);
  const touch = useRef<number | null>(null);

  useEffect(() => {
    // Keep the chosen thumbnail in view.
    // Scroll only the strip itself, never the page.
    const box = thumbs.current;
    const el = box?.children[i] as HTMLElement | undefined;
    if (box && el) box.scrollTo({ left: el.offsetLeft - (box.clientWidth - el.clientWidth) / 2, behavior: "smooth" });
  }, [i]);

  if (n === 0) return null;

  const swipe = {
    onTouchStart: (e: React.TouchEvent) => (touch.current = e.touches[0].clientX),
    onTouchEnd: (e: React.TouchEvent) => {
      if (touch.current == null) return;
      const dx = e.changedTouches[0].clientX - touch.current;
      if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1);
      touch.current = null;
    },
  };

  const arrow = "absolute top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full bg-deep/70 text-white backdrop-blur hover:bg-deep";

  return (
    <section aria-label={`Photos of ${name}`} className="min-w-0 max-w-full">
      <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-ink" tabIndex={0} onKeyDown={(e) => { if (e.key === "ArrowRight") go(1); if (e.key === "ArrowLeft") go(-1); }} {...swipe}>
        <Frame key={images[i]} src={images[i]} alt={`${name}, photo ${i + 1} of ${n}`} eager={i === 0} />
        {n > 1 && (
          <>
            <button onClick={() => go(-1)} aria-label="Previous photo" className={`${arrow} left-3`}><ChevronLeft size={22} /></button>
            <button onClick={() => go(1)} aria-label="Next photo" className={`${arrow} right-3`}><ChevronRight size={22} /></button>
          </>
        )}
        <span className="pointer-events-none absolute bottom-3 left-3 flex items-center gap-1.5 rounded-full bg-deep/70 px-3 py-1.5 text-sm text-white backdrop-blur">
          {i + 1} of {n}
        </span>
      </div>

      {n > 1 && (
        <div ref={thumbs} className="relative mt-3 flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Choose a photo">
          {images.map((src, k) => (
            <button
              key={src}
              role="tab"
              aria-selected={k === i}
              aria-label={`Photo ${k + 1}`}
              onClick={() => setI(k)}
              className={`h-16 w-20 shrink-0 overflow-hidden rounded-lg transition-opacity ${k === i ? "ring-2 ring-ink ring-offset-2 ring-offset-paper" : "opacity-60 hover:opacity-100"}`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={src} alt="" loading="lazy" className="h-full w-full object-cover" />
            </button>
          ))}
        </div>
      )}

    </section>
  );
}
