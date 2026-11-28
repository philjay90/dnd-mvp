"use client";

import { useActionState, type ReactNode } from "react";

/** One text field + submit, wired to a server action that may return an error. */
export function SimpleForm({
  action,
  name,
  label,
  submit,
  maxLength,
  placeholder,
  footer,
}: {
  action: (s: { error?: string }, f: FormData) => Promise<{ error?: string }>;
  name: string;
  label: string;
  submit: string;
  maxLength: number;
  placeholder?: string;
  /** Under the button in the bottom bar (e.g. Back). */
  footer?: ReactNode;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  return (
    <form className="fill" action={formAction}>
      <label htmlFor={name}>{label}</label>
      <input id={name} name={name} type="text" required maxLength={maxLength} placeholder={placeholder} autoComplete="off" />
      {state.error && <p className="error" role="alert">{state.error}</p>}
      <div className="sticky-confirm">
        <button className="btn" type="submit" disabled={pending}>{pending ? "..." : submit}</button>
        {footer && <div className="bar-back">{footer}</div>}
      </div>
    </form>
  );
}
