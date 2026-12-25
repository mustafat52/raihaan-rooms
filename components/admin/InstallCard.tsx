"use client";

import { useEffect, useState } from "react";
import { Download, X } from "lucide-react";

type InstallEvent = Event & { prompt: () => Promise<void> };

// Offers "add to home screen". Hidden once installed or dismissed.
export default function InstallCard({ storageKey = "admin-install-dismissed" }: { storageKey?: string }) {
  const [evt, setEvt] = useState<InstallEvent | null>(null);
  const [ios, setIos] = useState(false);
  const [hidden, setHidden] = useState(true);

  useEffect(() => {
    let dismissed = false;
    try {
      dismissed = localStorage.getItem(storageKey) === "1";
    } catch {}
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true;
    if (dismissed || standalone) return;

    const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent);
    setIos(isIos);
    setHidden(!isIos);
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setEvt(e as InstallEvent);
      setHidden(false);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, [storageKey]);

  if (hidden) return null;

  function dismiss() {
    setHidden(true);
    try {
      localStorage.setItem(storageKey, "1");
    } catch {}
  }

  return (
    <div className="navy-panel relative mb-6 overflow-hidden rounded-3xl p-5 shadow-raised ring-1 ring-inset ring-brass/25 sm:p-6">
      {/* Faint arch outline drifting off the corner, echoing the mark. */}
      <span
        className="arch pointer-events-none absolute -right-10 -top-14 h-44 w-32 border border-brass/15"
        aria-hidden
      />
      <span
        className="arch pointer-events-none absolute -right-4 -top-8 h-44 w-32 border border-white/[0.06]"
        aria-hidden
      />
      <button
        onClick={dismiss}
        aria-label="Dismiss"
        className="pressable absolute right-2 top-2 z-10 grid h-11 w-11 place-items-center rounded-full text-white/70 hover:bg-white/10 hover:text-white focus-visible:outline-brass"
      >
        <X size={18} aria-hidden />
      </button>
      <div className="relative">
        <span
          className="mb-3 block h-[3px] w-11 rounded-full bg-gradient-to-r from-brass to-gold"
          aria-hidden
        />
        <p className="pr-10 font-display text-2xl">Keep this app on your phone</p>
        {ios ? (
          <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-white/75">
            Tap the Share button in Safari, then choose{" "}
            <b className="font-semibold text-white">Add to Home Screen</b>. It opens like any other app.
          </p>
        ) : (
          <>
            <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-white/75">
              Add it to your home screen to open it in one tap, full screen.
            </p>
            <button
              onClick={async () => {
                await evt?.prompt();
                setHidden(true);
              }}
              className="pressable mt-5 inline-flex min-h-11 items-center gap-2 rounded-full bg-brass bg-gradient-to-b from-white/25 to-transparent px-5 text-sm font-semibold text-ink shadow-[inset_0_1px_0_rgb(255_255_255/0.35),0_10px_24px_-10px_rgb(217_164_65/0.8)] ring-1 ring-inset ring-white/20 hover:brightness-105 focus-visible:outline-brass"
            >
              <Download size={16} aria-hidden /> Install app
            </button>
          </>
        )}
      </div>
    </div>
  );
}
