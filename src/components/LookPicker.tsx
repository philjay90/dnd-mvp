"use client";

import { useState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { AGE_STEPS, BUILD_STEPS, LOOK_CATEGORIES, type Look } from "@/engine/looks";

/**
 * Sliders and tick-boxes for a character's look. Nothing happens until the
 * confirm button below is pressed.
 */
export function LookPicker({
  initial,
  confirm,
  action,
  onConfirm,
  footer,
  note,
}: {
  initial: Look;
  confirm: string;
  action?: (form: FormData) => void | Promise<void>;
  onConfirm?: (look: Look) => void;
  footer?: ReactNode;
  note?: string;
}) {
  const [look, setLook] = useState<Look>(initial);
  const set = <K extends keyof Look>(k: K, v: Look[K]) => setLook((l) => ({ ...l, [k]: v }));

  const body = (
    <>
      <Slider label="Build" name="build" steps={BUILD_STEPS} value={look.build} onChange={(v) => set("build", v)} />
      <Slider label="Age" name="age" steps={AGE_STEPS} value={look.age} onChange={(v) => set("age", v)} />
      {LOOK_CATEGORIES.map((cat) => (
        <fieldset key={cat.id} className="chips">
          <legend>{cat.label}</legend>
          {cat.options.map((o) => {
            const on = look[cat.id] === o.id;
            return (
              <label key={o.id} className={`chip${on ? " on" : ""}`}>
                <input type="radio" name={cat.id} value={o.id} checked={on} onChange={() => set(cat.id, o.id)} />
                <span className="box" aria-hidden="true">{on ? "[X]" : "[ ]"}</span> {o.label}
              </label>
            );
          })}
        </fieldset>
      ))}
      {note && <p className="dim line">{note}</p>}
      <Confirm label={confirm} submit={!!action} onClick={onConfirm ? () => onConfirm(look) : undefined} footer={footer} />
    </>
  );
  return action ? <form className="fill" action={action}>{body}</form> : <div className="fill">{body}</div>;
}

function Slider({
  label,
  name,
  steps,
  value,
  onChange,
}: {
  label: string;
  name: string;
  steps: string[];
  value: number;
  onChange: (v: number) => void;
}) {
  return (
    <label className="slider">
      <span>
        {label}: <b>{steps[value]}</b>
      </span>
      <input type="range" name={name} min={0} max={steps.length - 1} step={1} value={value} onChange={(e) => onChange(Number(e.target.value))} />
    </label>
  );
}

function Confirm({ label, submit, onClick, footer }: { label: string; submit: boolean; onClick?: () => void; footer?: ReactNode }) {
  const { pending } = useFormStatus();
  return (
    <div className="sticky-confirm">
      <button type={submit ? "submit" : "button"} disabled={pending} onClick={onClick}>
        {pending ? <span className="blink">Sending to the painter...</span> : label}
      </button>
      {footer && <div className="bar-back">{footer}</div>}
    </div>
  );
}
