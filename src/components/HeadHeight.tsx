"use client";

import { useEffect } from "react";

/** Publishes the pinned art + title bar height as --head-h, so other sticky rows (the foe being fought) sit just below it. */
export function HeadHeight() {
  useEffect(() => {
    const head = document.querySelector(".head");
    if (!head) return;
    const set = () => document.documentElement.style.setProperty("--head-h", `${head.getBoundingClientRect().height}px`);
    set();
    const ro = new ResizeObserver(set);
    ro.observe(head);
    return () => ro.disconnect();
  }, []);
  return null;
}
