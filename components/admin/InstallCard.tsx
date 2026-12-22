"use client";

import { useEffect, useState } from "react";
import { Download, X } from "lucide-react";

type InstallEvent = Event & { prompt: () => Promise<void> };

// Offers "add to home screen". Hidden once installed or dismissed.
export default function InstallCard() {
  const [evt, setEvt] = useState<InstallEvent | null>(null);
  const [ios, setIos] = useState(false);
  const [hidden, setHidden] = useState(true);

  useEffect(() => {
    let dismissed = false;
    try {
      dismissed = localStorage.getItem("admin-install-dismissed") === "1";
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
  }, []);

  if (hidden) return null;

  function dismiss() {
    setHidden(true);
    try {
      localStorage.setItem("admin-install-dismissed", "1");
    } catch {}
  }

  return (
    <div className="relative mb-6 rounded-3xl bg-navy-2 p-5 text-white">
      <button onClick={dismiss} aria-label="Dismiss" className="absolute right-2 top-2 grid h-11 w-11 place-items-center rounded-full hover:bg-white/10">
        <X size={18} />
      </button>
      <p className="font-display text-2xl">Keep this app on your phone</p>
      {ios ? (
        <p className="mt-1 max-w-sm text-sm text-white/75">
          Tap the Share button in Safari, then choose <b>Add to Home Screen</b>. It opens like any other app.
        </p>
      ) : (
        <>
          <p className="mt-1 max-w-sm text-sm text-white/75">Add it to your home screen to open it in one tap, full screen.</p>
          <button
            onClick={async () => {
              await evt?.prompt();
              setHidden(true);
            }}
            className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-full bg-brass px-5 text-sm font-semibold text-ink hover:bg-white"
          >
            <Download size={16} aria-hidden /> Install app
          </button>
        </>
      )}
    </div>
  );
}
