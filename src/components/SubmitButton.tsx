"use client";

import { useFormStatus } from "react-dom";
import type { ReactNode } from "react";

/** A submit button that shows it's working while its form's server action runs. */
export function SubmitButton({
  children,
  className,
  pendingText = "Working...",
  name,
  value,
}: {
  children: ReactNode;
  className?: string;
  pendingText?: string;
  name?: string;
  value?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={className} disabled={pending} name={name} value={value} aria-busy={pending}>
      {pending ? <span className="blink">{pendingText}</span> : children}
    </button>
  );
}
