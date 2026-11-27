"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";
import { Choices } from "@/components/Screen";

export interface ChoiceView {
  id: string;
  label: string;
  classOnly?: string;
  /** e.g. "Stealth check, DC 12" */
  check?: string;
  /** e.g. "Best: Wren +7 (Criminal past). You: +7" */
  hint?: string;
  voters: { name: string; cls: string }[];
}

export function VoteForm({
  action,
  choices,
  myChoice,
  canOverride,
  overriding,
}: {
  action: (form: FormData) => Promise<void>;
  choices: ChoiceView[];
  myChoice?: string;
  canOverride: boolean;
  overriding: boolean;
}) {
  // Remember the tapped choice so it stays highlighted while the server works.
  const [picked, setPicked] = useState<string | undefined>(myChoice);
  return (
    <form action={action}>
      <ChoiceButtons choices={choices} picked={picked} onPick={setPicked} />
      {canOverride && (
        <label className="check">
          <input type="checkbox" name="override" defaultChecked={overriding} /> Use my one override this adventure: my
          choice wins no matter how the others vote.
        </label>
      )}
    </form>
  );
}

function ChoiceButtons({
  choices,
  picked,
  onPick,
}: {
  choices: ChoiceView[];
  picked?: string;
  onPick: (id: string) => void;
}) {
  const { pending } = useFormStatus();
  return (
    <>
      {pending && <p className="ok blink">Locking in your choice...</p>}
      <Choices>
        {choices.map((c) => (
          <li key={c.id}>
            <button
              type="submit"
              name="choice"
              value={c.id}
              aria-pressed={picked === c.id}
              disabled={pending}
              className={c.classOnly ? `only-${c.classOnly}` : undefined}
              onClick={() => onPick(c.id)}
            >
              <span>
                {c.classOnly && <span className={`badge cls-${c.classOnly}`}>{c.classOnly.toUpperCase()} ONLY</span>}
                {c.label}
                {c.check && <span className="sub">Roll: {c.check}</span>}
                {c.hint && <span className="meta dim">{c.hint}</span>}
                {c.voters.length > 0 && (
                  <span className="voters">
                    Picked by:{" "}
                    {c.voters.map((v, i) => (
                      <span key={v.name} className={`cls-${v.cls}`}>
                        {i ? ", " : ""}
                        {v.name}
                      </span>
                    ))}
                  </span>
                )}
              </span>
            </button>
          </li>
        ))}
      </Choices>
    </>
  );
}
