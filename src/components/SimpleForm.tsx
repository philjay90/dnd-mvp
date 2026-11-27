"use client";

import { useActionState } from "react";

/** One text field + submit, wired to a server action that may return an error. */
export function SimpleForm({
  action,
  name,
  label,
  submit,
  maxLength,
  placeholder,
}: {
  action: (s: { error?: string }, f: FormData) => Promise<{ error?: string }>;
  name: string;
  label: string;
  submit: string;
  maxLength: number;
  placeholder?: string;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  return (
    <form action={formAction}>
      <label htmlFor={name}>{label}</label>
      <input id={name} name={name} type="text" required maxLength={maxLength} placeholder={placeholder} autoComplete="off" />
      {state.error && <p className="error" role="alert">{state.error}</p>}
      <button className="btn" type="submit" disabled={pending}>{pending ? "..." : submit}</button>
    </form>
  );
}
