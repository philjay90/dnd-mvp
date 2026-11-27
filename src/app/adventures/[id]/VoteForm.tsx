"use client";

import { Pick } from "@/components/Pick";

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
  return (
    <Pick
      action={action}
      name="choice"
      initial={myChoice ? [myChoice] : []}
      confirm={myChoice ? "Change my vote" : "Lock in my choice"}
      empty="Tick a choice first"
      pendingText="Locking in your choice..."
      options={choices.map((c) => ({
        id: c.id,
        className: c.classOnly ? `only-${c.classOnly}` : undefined,
        title: (
          <>
            {c.classOnly && <span className={`badge cls-${c.classOnly}`}>{c.classOnly.toUpperCase()} ONLY</span>}
            {c.label}
          </>
        ),
        sub: c.check ? `Roll: ${c.check}` : undefined,
        extra: (
          <>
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
          </>
        ),
      }))}
    >
      {canOverride && (
        <label className="check">
          <input type="checkbox" name="override" defaultChecked={overriding} /> Use my one override this adventure: my
          choice wins no matter how the others vote.
        </label>
      )}
    </Pick>
  );
}
