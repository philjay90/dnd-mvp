"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";

/** A boxed window over the scene art. */
export function ArtModal({ title, children, foot }: { title?: string; children: ReactNode; foot: ReactNode }) {
  return (
    <div className="art-modal" role="dialog" aria-label={title}>
      <div className="art-modal-box">
        {title && <div className="art-modal-title">{title}</div>}
        {children}
        <div className="art-modal-foot">{foot}</div>
      </div>
    </div>
  );
}

export interface DiceStep {
  kind: "dice";
  title: string;
  dc: number;
  rolls: { name: string; roll: number; bonus: number; total: number }[];
  success: boolean;
}
export interface TextStep {
  kind: "text";
  title: string;
  body: ReactNode;
}
export type ResultStep = DiceStep | TextStep;

/**
 * What happened last turn, as a short sequence of pop-ups over the art:
 * the dice (if any), then the story. Closing the last one moves the player on.
 */
export function ResultSequence({
  steps,
  action,
  finalLabel,
}: {
  steps: ResultStep[];
  action: () => Promise<void>;
  finalLabel: string;
}) {
  const [i, setI] = useState(0);
  const step = steps[i];
  const last = i === steps.length - 1;
  const next = last ? (
    <form action={action}>
      <FinalButton label={finalLabel} />
    </form>
  ) : (
    <button type="button" onClick={() => setI(i + 1)}>
      Next ▶
    </button>
  );
  const counter = steps.length > 1 ? <span className="more">{i + 1}/{steps.length}</span> : <span />;

  if (step.kind === "dice") {
    return (
      <ArtModal title={step.title} foot={<>{counter}{next}</>}>
        <DiceRoll key={i} step={step} />
      </ArtModal>
    );
  }
  return (
    <ArtModal title={step.title} foot={<>{counter}{next}</>}>
      <ScrollBody key={i}>{step.body}</ScrollBody>
    </ArtModal>
  );
}

/** Scrolling text that says when there is more below. */
function ScrollBody({ children }: { children: ReactNode }) {
  const [more, setMore] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const check = () => {
    const el = ref.current;
    if (el) setMore(el.scrollHeight - el.scrollTop - el.clientHeight > 4);
  };
  useEffect(check, []);
  return (
    <div className="art-modal-body" ref={ref} onScroll={check}>
      {children}
      {more && <div className="scroll-hint blink">▼ scroll</div>}
    </div>
  );
}

function FinalButton({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending}>
      {pending ? <span className="blink">...</span> : label}
    </button>
  );
}

/** The number flickers through random values for a moment, then lands on the real roll. */
function DiceRoll({ step }: { step: DiceStep }) {
  const [rolling, setRolling] = useState(true);
  // Start on the real numbers so server and browser render the same thing.
  const [faces, setFaces] = useState(step.rolls.map((r) => r.roll));
  useEffect(() => {
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      setRolling(false);
      return;
    }
    const tick = setInterval(() => setFaces(step.rolls.map(() => 1 + Math.floor(Math.random() * 20))), 70);
    const stop = setTimeout(() => {
      clearInterval(tick);
      setRolling(false);
    }, 1100);
    return () => {
      clearInterval(tick);
      clearTimeout(stop);
    };
  }, [step]);

  return (
    <>
      <div className={`dice-stage${step.rolls.length > 2 ? " many" : ""}`}>
        {step.rolls.map((r, k) => {
          const shown = rolling ? faces[k] : r.roll;
          const cls = rolling ? "rolling" : r.roll === 20 ? "crit" : r.roll === 1 ? "fumble" : "";
          return (
            <div key={k} className={`die ${cls}`}>
              <span className="roll-num" aria-label={rolling ? "rolling" : `rolled ${r.roll}`}>
                {shown}
              </span>
              <span className="who">{r.name}</span>
              <span className="sum">
                {rolling ? "..." : `${r.roll} ${r.bonus >= 0 ? "+" : "−"} ${Math.abs(r.bonus)} = ${r.total}`}
              </span>
            </div>
          );
        })}
      </div>
      <div className={`verdict ${rolling ? "dim" : step.success ? "result-ok" : "result-bad"}`}>
        {rolling ? `Needs ${step.dc}` : step.success ? `SUCCESS (needed ${step.dc})` : `FAILURE (needed ${step.dc})`}
      </div>
    </>
  );
}
