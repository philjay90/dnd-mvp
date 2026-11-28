"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";

/**
 * A button for actions that need a second look (leave, delete, dismiss).
 * The first tap only arms it: it turns red and asks to be tapped again,
 * with a Cancel beside it. The second tap does the action.
 */
export function ConfirmButton({
  action,
  label,
  armedLabel,
  pendingText = "Working...",
  wide = false,
}: {
  action: () => void | Promise<void>;
  label: string;
  /** Text once armed, e.g. "Tap again to leave". */
  armedLabel: string;
  pendingText?: string;
  /** Full-width button instead of a text link. */
  wide?: boolean;
}) {
  const [armed, setArmed] = useState(false);
  return (
    <form action={action} className={`confirm2${wide ? " wide" : ""}`}>
      <Inner armed={armed} setArmed={setArmed} label={label} armedLabel={armedLabel} pendingText={pendingText} />
    </form>
  );
}

function Inner({
  armed,
  setArmed,
  label,
  armedLabel,
  pendingText,
}: {
  armed: boolean;
  setArmed: (v: boolean) => void;
  label: string;
  armedLabel: string;
  pendingText: string;
}) {
  const { pending } = useFormStatus();
  return (
    <>
      <button
        type={armed ? "submit" : "button"}
        className={`confirm2-btn${armed ? " armed" : ""}`}
        disabled={pending}
        aria-busy={pending}
        onClick={armed ? undefined : (e) => { e.preventDefault(); setArmed(true); }}
      >
        {pending ? <span className="blink">{pendingText}</span> : armed ? armedLabel : label}
      </button>
      {armed && !pending && (
        <button type="button" className="linkbtn confirm2-cancel" onClick={() => setArmed(false)}>
          Cancel
        </button>
      )}
    </>
  );
}
