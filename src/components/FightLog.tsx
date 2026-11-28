"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import type { FightRoll } from "@/engine/combat";

/**
 * Plays a fight turn back line by line instead of all at once. A line decided
 * by a roll shows a flickering d20 that lands on the real number first; other
 * lines type out quickly. Tap the log to skip to the end. `after` (enemy
 * health, the story) appears once it has finished.
 */
export function FightLog({
  lines,
  rolls = {},
  after,
}: {
  lines: string[];
  rolls?: Record<number, FightRoll>;
  after?: ReactNode;
}) {
  // Start finished on the server so the page renders everything without scripts.
  const [shown, setShown] = useState(lines.length);
  const [phase, setPhase] = useState<"roll" | "type" | "done">("done");
  const [chars, setChars] = useState(0);
  const [face, setFace] = useState(0);
  const endRef = useRef<HTMLLIElement>(null);
  const done = shown >= lines.length && phase === "done";

  // Begin the playback once in the browser (skipped for reduced motion).
  useEffect(() => {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    setShown(0);
    setPhase(rolls[0] ? "roll" : "type");
    setChars(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (shown >= lines.length) return;
    const line = lines[shown];
    if (phase === "roll") {
      const tick = setInterval(() => setFace(1 + Math.floor(Math.random() * 20)), 60);
      const stop = setTimeout(() => { clearInterval(tick); setPhase("type"); setChars(0); }, 520);
      return () => { clearInterval(tick); clearTimeout(stop); };
    }
    if (phase === "type") {
      if (chars >= line.length) {
        const pause = setTimeout(() => {
          const n = shown + 1;
          setShown(n);
          if (n >= lines.length) setPhase("done");
          else { setPhase(rolls[n] ? "roll" : "type"); setChars(0); }
        }, line.startsWith("Round ") ? 380 : 200);
        return () => clearTimeout(pause);
      }
      const t = setTimeout(() => setChars((c) => Math.min(line.length, c + 4)), 16);
      return () => clearTimeout(t);
    }
  }, [shown, phase, chars, lines, rolls]);

  // Keep the newest line in view as it plays.
  useEffect(() => { endRef.current?.scrollIntoView({ block: "nearest" }); }, [shown, phase]);

  const skip = () => { setShown(lines.length); setPhase("done"); };
  const cls = (l: string) =>
    l.startsWith("Round ") ? "round" : /knocked out|is down/i.test(l) ? "ko" : /falls!|fight is won|back up|Healing|Cure/.test(l) ? "good" : undefined;

  const visible = done ? lines.length : Math.min(lines.length, shown + 1);
  return (
    <>
      <ul className="fightlog" onClick={done ? undefined : skip} aria-live="polite">
        {lines.slice(0, visible).map((l, k) => {
          const current = !done && k === shown;
          const r = rolls[k];
          const rolling = current && phase === "roll";
          return (
            <li key={k} className={cls(l)} ref={k === visible - 1 ? endRef : undefined}>
              {r && (
                <span className={`fl-die${rolling ? " rolling" : r.roll === 20 ? " crit" : r.roll === 1 ? " fumble" : r.ok ? " ok" : " bad"}`} title={`${r.who}: ${r.roll} ${r.bonus >= 0 ? "+" : "−"} ${Math.abs(r.bonus)} = ${r.total} vs ${r.vs}`}>
                  {rolling ? face : r.roll}
                </span>
              )}
              {rolling ? <span className="dim">{r!.who} rolls{r!.kind === "save" ? " to dodge" : ""}...</span> : current ? l.slice(0, chars) : l}
              {r && !rolling && (!current || chars >= l.length) && (
                <span className="fl-sum dim"> ({r.total} vs {r.kind === "save" ? "DC" : "AC"} {r.vs})</span>
              )}
            </li>
          );
        })}
      </ul>
      {!done && (
        <button type="button" className="linkbtn fl-skip" onClick={skip}>Skip ▶▶</button>
      )}
      {done && after}
    </>
  );
}
