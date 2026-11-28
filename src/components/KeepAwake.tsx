"use client";

import { useEffect } from "react";

/**
 * Keeps the phone screen on while an adventure is open, so it doesn't dim
 * mid-read. Uses the browser's Screen Wake Lock where it exists (iOS 16.4+,
 * Chrome); does nothing elsewhere. The browser releases it when the tab is
 * hidden, so it is asked for again when the page comes back.
 */
export function KeepAwake() {
  useEffect(() => {
    type Lock = { release: () => Promise<void> };
    const nav = navigator as Navigator & { wakeLock?: { request: (t: "screen") => Promise<Lock> } };
    if (!nav.wakeLock) return;
    let lock: Lock | null = null;
    let alive = true;
    const ask = () => {
      if (document.visibilityState !== "visible") return;
      nav.wakeLock!.request("screen").then((l) => { if (alive) lock = l; else void l.release(); }).catch(() => {});
    };
    ask();
    document.addEventListener("visibilitychange", ask);
    return () => {
      alive = false;
      document.removeEventListener("visibilitychange", ask);
      void lock?.release().catch(() => {});
    };
  }, []);
  return null;
}
