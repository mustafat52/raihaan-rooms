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
    <div className="relative mb-5 rounded-lg border border-[#d9d1bf] bg-[#fffdf7] px-4 py-3.5">
      <button
        onClick={dismiss}
        aria-label="Dismiss"
        className="absolute right-1 top-1 grid h-11 w-11 place-items-center rounded-lg text-[#5f6459] hover:bg-[#faf6ea] hover:text-[#22251f]"
      >
        <X size={18} aria-hidden />
      </button>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pr-10">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold">Keep this on your phone</p>
          <p className="mt-0.5 text-sm leading-relaxed text-[#5f6459]">
            {ios ? (
              <>Tap Share in Safari, then <b className="font-semibold text-[#22251f]">Add to Home Screen</b>.</>
            ) : (
              "Add it to the home screen to open the front desk in one tap."
            )}
          </p>
        </div>
        {!ios && (
          <button
            onClick={async () => {
              await evt?.prompt();
              setHidden(true);
            }}
            className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-[#22251f] bg-[#22251f] px-4 text-sm font-semibold text-white hover:bg-[#34382f]"
          >
            <Download size={16} aria-hidden /> Install
          </button>
        )}
      </div>
    </div>
  );
}
