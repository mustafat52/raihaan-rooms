"use client";

import { useEffect } from "react";

/** Registers the app's service worker (static-file cache + offline page). */
export default function RegisterSW({ src = "/admin-sw.js", scope = "/admin" }: { src?: string; scope?: string }) {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register(src, { scope }).catch(() => {});
  }, [src, scope]);
  return null;
}
