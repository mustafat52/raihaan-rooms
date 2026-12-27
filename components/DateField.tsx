"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CalendarDays, ChevronLeft, ChevronRight, X } from "lucide-react";
import { FATEMI_MONTHS, toFatemi } from "@/lib/fatemi";
import { todayISO } from "@/lib/hijri";
import { fmtDate } from "@/lib/time";

const WEEK = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const pad = (n: number) => String(n).padStart(2, "0");
const iso = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`;

/**
 * A date picker that opens as a sheet. Every day shows its Fatemi date underneath,
 * and a stay's nights are shaded when a start date is given.
 */
export default function DateField({
  value,
  onChange,
  min,
  rangeFrom,
  placeholder = "Add date",
  label,
  className = "",
  showIcon = true,
  id,
  ariaInvalid,
  describedBy,
}: {
  value: string;
  onChange: (v: string) => void;
  min?: string;
  /** When picking a check-out: the check-in, so the nights in between are shaded. */
  rangeFrom?: string;
  placeholder?: string;
  label: string;
  className?: string;
  showIcon?: boolean;
  id?: string;
  ariaInvalid?: boolean;
  describedBy?: string;
}) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);
  const closer = useRef<HTMLButtonElement>(null);
  const today = todayISO();
  const floor = min && min > today ? min : today;
  const start = value || rangeFrom || floor;
  const [view, setView] = useState({ y: Number(start.slice(0, 4)), m: Number(start.slice(5, 7)) - 1 });

  useEffect(() => setMounted(true), []);

  function show() {
    const s = value || rangeFrom || floor;
    setView({ y: Number(s.slice(0, 4)), m: Number(s.slice(5, 7)) - 1 });
    setOpen(true);
  }
  function close() {
    setOpen(false);
    opener.current?.focus();
  }

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closer.current?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        close();
      }
    };
    window.addEventListener("keydown", key, true);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", key, true);
    };
  }, [open]);

  const cells = useMemo(() => {
    const first = new Date(Date.UTC(view.y, view.m, 1)).getUTCDay();
    const days = new Date(Date.UTC(view.y, view.m + 1, 0)).getUTCDate();
    return [...Array(first).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)] as (number | null)[];
  }, [view]);

  const shift = (d: number) =>
    setView((v) => {
      const t = v.m + d;
      return { y: v.y + Math.floor(t / 12), m: ((t % 12) + 12) % 12 };
    });
  const canPrev = iso(view.y, view.m, 1) > iso(Number(floor.slice(0, 4)), Number(floor.slice(5, 7)) - 1, 1);

  // The Fatemi month (or two) that this view covers, for the sheet's sub-heading.
  const hijri = useMemo(() => {
    const a = toFatemi(iso(view.y, view.m, 1));
    const b = toFatemi(iso(view.y, view.m, new Date(Date.UTC(view.y, view.m + 1, 0)).getUTCDate()));
    const name = (x: typeof a) => `${FATEMI_MONTHS[x.m - 1]} ${x.y}`;
    return a.m === b.m ? name(a) : `${name(a)} to ${name(b)}`;
  }, [view]);

  return (
    <>
      <button
        ref={opener}
        id={id}
        type="button"
        aria-invalid={ariaInvalid || undefined}
        aria-describedby={describedBy}
        onClick={show}
        aria-haspopup="dialog"
        aria-label={value ? `${label}: ${fmtDate(value, "long")}. Change` : `${label}. Choose a date`}
        className={`flex items-center justify-between gap-2 text-left ${className}`}
      >
        <span className={value ? "" : "text-slate/60"}>{value ? fmtDate(value, "day") : placeholder}</span>
        {showIcon && <CalendarDays size={18} aria-hidden className="shrink-0 text-slate/70" />}
      </button>

      {open &&
        mounted &&
        createPortal(
          <div className="fixed inset-0 z-[70] flex items-end justify-center md:items-center md:p-6">
            <button type="button" aria-label="Close calendar" tabIndex={-1} onClick={close} className="absolute inset-0 bg-deep/60" />
            <div role="dialog" aria-modal="true" aria-label={label} className="relative w-full max-w-sm rounded-t-[1.5rem] bg-paper p-5 pb-[max(1.75rem,env(safe-area-inset-bottom))] shadow-2xl md:rounded-3xl md:pb-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm text-slate">{label}</p>
                  <p className="font-display text-2xl leading-tight">{value ? fmtDate(value, "long").replace(/^\w+, /, "") : "Choose a date"}</p>
                </div>
                <button ref={closer} type="button" onClick={close} aria-label="Close" className="-mr-2 -mt-1 grid size-11 place-items-center rounded-full hover:bg-sand">
                  <X size={20} aria-hidden />
                </button>
              </div>

              <div className="mt-4 flex items-center justify-between">
                <button type="button" onClick={() => shift(-1)} disabled={!canPrev} aria-label="Previous month" className="grid size-11 place-items-center rounded-full hover:bg-sand disabled:opacity-30">
                  <ChevronLeft size={20} aria-hidden />
                </button>
                <div className="text-center">
                  <p className="font-medium" aria-live="polite">{MONTHS[view.m]} {view.y}</p>
                  <p className="text-xs text-gold">{hijri}</p>
                </div>
                <button type="button" onClick={() => shift(1)} aria-label="Next month" className="grid size-11 place-items-center rounded-full hover:bg-sand">
                  <ChevronRight size={20} aria-hidden />
                </button>
              </div>

              <div className="mt-2 grid grid-cols-7 text-center text-xs text-slate" aria-hidden>
                {WEEK.map((w) => <span key={w} className="py-1">{w}</span>)}
              </div>
              <div className="grid grid-cols-7 gap-y-1">
                {cells.map((d, i) => {
                  if (d == null) return <span key={`b${i}`} />;
                  const date = iso(view.y, view.m, d);
                  const off = date < floor;
                  const sel = date === value;
                  const edge = !!rangeFrom && date === rangeFrom;
                  const between = !!rangeFrom && !!value && value > rangeFrom && date > rangeFrom && date < value;
                  const h = toFatemi(date);
                  return (
                    <button
                      key={date}
                      type="button"
                      disabled={off}
                      aria-pressed={sel}
                      aria-label={`${fmtDate(date, "long")}, ${h.d} ${FATEMI_MONTHS[h.m - 1]}`}
                      onClick={() => {
                        onChange(date);
                        close();
                      }}
                      className={`relative grid h-12 place-items-center rounded-xl text-base transition-colors ${
                        sel ? "bg-ink font-semibold text-white" : edge ? "bg-sand font-semibold" : between ? "bg-sand" : off ? "text-slate/30" : "hover:bg-sand"
                      } ${date === today && !sel ? "ring-1 ring-inset ring-gold" : ""}`}
                    >
                      <span className="leading-none">{d}</span>
                      <span className={`-mt-2.5 text-[10px] leading-none ${sel ? "text-brass" : off ? "text-slate/25" : "text-gold"}`}>
                        {h.d === 1 ? FATEMI_MONTHS[h.m - 1].slice(0, 3) : h.d}
                      </span>
                    </button>
                  );
                })}
              </div>
              <p className="mt-3 text-xs text-slate">Small numbers are the Fatemi date.</p>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
