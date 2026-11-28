"use client";

import { useState, type ReactNode } from "react";
import type { Tab } from "./Explore";

/**
 * Decide / Look / Talk / Kit. Every panel is already on the page; switching
 * only shows a different one, so it's instant (no page load), and a half-ticked
 * choice in one tab is still ticked when you come back to it.
 */
export function Tabs({ tabs, initial, panels }: { tabs: { id: Tab; label: string }[]; initial: Tab; panels: Partial<Record<Tab, ReactNode>> }) {
  const [current, setCurrent] = useState<Tab>(initial);
  const show = (t: Tab) => {
    setCurrent(t);
    // Remember the tab in the address (no navigation), so a refresh lands on it.
    const url = new URL(window.location.href);
    if (t === "decide") url.searchParams.delete("tab");
    else url.searchParams.set("tab", t);
    url.searchParams.delete("act");
    url.searchParams.delete("e");
    window.history.replaceState(window.history.state, "", url);
  };
  return (
    <>
      {tabs.length > 1 && (
        <nav className="tabs" role="tablist" aria-label="What to do">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={t.id === current}
              className={t.id === current ? "tab on" : "tab"}
              onClick={() => show(t.id)}
            >
              {t.label}
            </button>
          ))}
        </nav>
      )}
      {tabs.map((t) => (
        <div key={t.id} role="tabpanel" hidden={t.id !== current}>
          {panels[t.id]}
        </div>
      ))}
    </>
  );
}
