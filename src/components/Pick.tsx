"use client";

import { useState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";

/**
 * The game's one way to choose things: tick a box (or several), then press the
 * confirm button below the list. Nothing happens on the tick itself, so a stray
 * tap while scrolling is harmless.
 *
 * - `multiple` lets several be ticked (up to `max`); otherwise ticking one
 *   moves the tick.
 * - Pass `action` to submit a form (ticked ids are sent under `name`), or
 *   `onConfirm` to handle it in the browser.
 * - Labels are plain strings so server pages can render this directly.
 * - `children` go between the list and the confirm button (extra options).
 */
export interface PickOption {
  id: string;
  title: ReactNode;
  sub?: ReactNode;
  /** Extra lines under the title (hints, voters...). */
  extra?: ReactNode;
  className?: string;
  /** A picture for the details box (grid layout). */
  image?: string;
  /** More lines for the details box (grid layout). */
  details?: string[];
}

export function Pick({
  options,
  name = "pick",
  multiple = false,
  max,
  initial = [],
  confirm,
  empty = "Tick one first",
  pendingText = "Working...",
  action,
  onConfirm,
  note,
  layout = "list",
  footer,
  children,
}: {
  options: PickOption[];
  name?: string;
  multiple?: boolean;
  max?: number;
  initial?: string[];
  /** Button text once something is ticked. "{n}" is replaced by the count and "{s}" by a plural "s". */
  confirm: string;
  /** Button text while nothing is ticked. */
  empty?: string;
  pendingText?: string;
  action?: (form: FormData) => void | Promise<void>;
  onConfirm?: (picked: string[]) => void;
  /** Shown when the multiple-choice limit is reached. */
  note?: string;
  /** "grid": two columns of short names, with the ticked one's details in a box below. */
  layout?: "list" | "grid";
  children?: ReactNode;
  /** Shown under the confirm button, inside the bottom bar (e.g. a Back link). */
  footer?: ReactNode;
}) {
  const [picked, setPicked] = useState<string[]>(initial.filter((id) => options.some((o) => o.id === id)));
  const limit = multiple ? (max ?? options.length) : 1;
  const full = multiple && picked.length >= limit;

  function toggle(id: string) {
    setPicked((p) => {
      if (p.includes(id)) return p.filter((x) => x !== id);
      if (!multiple) return [id];
      return p.length >= limit ? p : [...p, id];
    });
  }

  const body = (
    <>
      <List options={options} name={name} picked={picked} full={full} toggle={toggle} grid={layout === "grid"} />
      {layout === "grid" && <Describe option={options.find((o) => o.id === picked[picked.length - 1])} />}
      {full && note && <p className="dim">{note}</p>}
      {children}
      <Confirm
        label={picked.length ? confirm.replace("{n}", String(picked.length)).replace("{s}", picked.length === 1 ? "" : "s") : empty}
        pendingText={pendingText}
        disabled={picked.length === 0}
        submit={!!action}
        onClick={onConfirm ? () => onConfirm(picked) : undefined}
        footer={footer}
      />
    </>
  );
  return action ? <form className="fill" action={action}>{body}</form> : <div className="fill">{body}</div>;
}

function Describe({ option }: { option?: PickOption }) {
  return (
    <div className="descbox" aria-live="polite">
      {option ? (
        <div className="desc-row">
          {option.image && <img className="desc-img" src={option.image} alt="" width={72} height={72} />}
          <div>
            <b>{option.title}</b>
            {option.sub && <>: {option.sub}</>}
            {option.details?.map((d, i) => (
              <div key={i} className="desc-line">{d}</div>
            ))}
          </div>
        </div>
      ) : (
        "Tick one to read about it."
      )}
    </div>
  );
}

function List({
  options,
  name,
  picked,
  full,
  toggle,
  grid,
}: {
  options: PickOption[];
  name: string;
  grid: boolean;
  picked: string[];
  full: boolean;
  toggle: (id: string) => void;
}) {
  const { pending } = useFormStatus();
  return (
    <ul className={grid ? "checklist grid" : "checklist"}>
      {options.map((o) => {
        const on = picked.includes(o.id);
        const blocked = !on && full;
        return (
          <li key={o.id}>
            <label className={`check-row${on ? " on" : ""}${blocked ? " blocked" : ""} ${o.className ?? ""}`}>
              <input
                type="checkbox"
                name={name}
                value={o.id}
                checked={on}
                disabled={blocked || pending}
                onChange={() => toggle(o.id)}
              />
              <span className="box" aria-hidden="true">{on ? "[X]" : "[ ]"}</span>
              <span>
                {o.title}
                {!grid && o.sub && <span className="sub">{o.sub}</span>}
                {o.extra}
              </span>
            </label>
          </li>
        );
      })}
    </ul>
  );
}

function Confirm({
  label,
  pendingText,
  disabled,
  submit,
  onClick,
  footer,
}: {
  label: string;
  pendingText: string;
  disabled: boolean;
  submit: boolean;
  onClick?: () => void;
  footer?: ReactNode;
}) {
  const { pending } = useFormStatus();
  return (
    <div className="sticky-confirm">
      <button type={submit ? "submit" : "button"} disabled={disabled || pending} onClick={onClick} aria-busy={pending}>
        {pending ? <span className="blink">{pendingText}</span> : label}
      </button>
      {footer && <div className="bar-back">{footer}</div>}
    </div>
  );
}
