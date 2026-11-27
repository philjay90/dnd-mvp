"use client";

import { useState } from "react";
import { SubmitButton } from "@/components/SubmitButton";

export type PickerOption = { id: string; title: string; bio: string };

/**
 * Tick the companions you want, then confirm. Nothing is added until the
 * confirm button is pressed, so a stray tap while scrolling is harmless.
 */
export function CompanionPicker({
  options,
  freeSeats,
  action,
}: {
  options: PickerOption[];
  freeSeats: number;
  action: (form: FormData) => void | Promise<void>;
}) {
  const [picked, setPicked] = useState<string[]>([]);
  const full = picked.length >= freeSeats;

  function toggle(id: string) {
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : full ? p : [...p, id]));
  }

  return (
    <form action={action}>
      <ul className="checklist">
        {options.map((o) => {
          const on = picked.includes(o.id);
          const blocked = !on && full;
          return (
            <li key={o.id}>
              <label className={`check-row${on ? " on" : ""}${blocked ? " blocked" : ""}`}>
                <input
                  type="checkbox"
                  name="companion"
                  value={o.id}
                  checked={on}
                  disabled={blocked}
                  onChange={() => toggle(o.id)}
                />
                <span className="box" aria-hidden="true">{on ? "[X]" : "[ ]"}</span>
                <span>
                  {o.title}
                  <span className="sub">{o.bio}</span>
                </span>
              </label>
            </li>
          );
        })}
      </ul>
      {full && freeSeats > 0 && <p className="dim">That fills every empty seat. Untick one to swap.</p>}
      {picked.length > 0 && (
        <div className="sticky-confirm">
          <SubmitButton pendingText="Adding...">
            Add {picked.length} companion{picked.length === 1 ? "" : "s"}
          </SubmitButton>
        </div>
      )}
    </form>
  );
}
