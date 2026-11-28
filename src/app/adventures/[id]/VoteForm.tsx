"use client";

import { Pick } from "@/components/Pick";

export interface ChoiceView {
  id: string;
  label: string;
  classOnly?: string;
  /** Opened up by something the party found or did. */
  unlocked?: boolean;
  /** e.g. "Stealth check, DC 12" */
  check?: string;
  /** e.g. "Best: Wren +7 (Criminal past). You: +7" */
  hint?: string;
  /** A one-line description (fight plans). */
  sub?: string;
  voters: { name: string; cls: string }[];
}

export function VoteForm({
  action,
  choices,
  myChoice,
  canOverride,
  overriding,
  fight = false,
  solo = false,
}: {
  action: (form: FormData) => Promise<void>;
  choices: ChoiceView[];
  myChoice?: string;
  canOverride: boolean;
  overriding: boolean;
  /** In a fight each player picks their own plan (no vote, no override). */
  fight?: boolean;
  /** Only one human player: the choice plays out at once, so the button just says Continue. */
  solo?: boolean;
}) {
  return (
    <Pick
      action={action}
      name="choice"
      initial={myChoice ? [myChoice] : []}
      confirm={solo ? "Continue" : fight ? (myChoice ? "Change my plan" : "Lock in my plan") : myChoice ? "Change my vote" : "Lock in my choice"}
      empty={fight ? "Tick a plan first" : "Tick a choice first"}
      pendingText={fight ? "Locking in your plan..." : "Locking in your choice..."}
      options={choices.map((c) => ({
        id: c.id,
        className: c.classOnly ? `only-${c.classOnly}` : undefined,
        title: (
          <>
            {c.classOnly && <span className={`badge cls-${c.classOnly}`}>{c.classOnly.toUpperCase()} ONLY</span>}
            {c.unlocked && <span className="badge ok">UNLOCKED</span>}
            {c.label}
          </>
        ),
        sub: c.check ? `Roll: ${c.check}` : c.sub,
        extra: (
          <>
            {c.hint && <span className="meta dim">{c.hint}</span>}
            {c.voters.length > 0 && (
              <span className="voters">
                {fight ? "Planned by" : "Picked by"}:{" "}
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
      {canOverride && !fight && (
        <label className="check">
          <input type="checkbox" name="override" defaultChecked={overriding} /> Use my one override: my pick wins
          whatever the others vote.
        </label>
      )}
    </Pick>
  );
}
