"use client";

import type React from "react";

import { useState } from "react";
import { ABILITIES, ABILITY_NAMES, abilityMod, signed, type Ability } from "@/engine/srd/core";
import {
  abilityScores,
  defaultBase,
  pointsSpent,
  POINT_BUY_BUDGET,
  POINT_BUY_COST,
  POINT_BUY_MAX,
  POINT_BUY_MIN,
} from "@/engine/character";

/**
 * Point buy with − and + beside each score. Buttons switch off at the limits
 * (8-15 each, 27 points in all). The background bonus is shown on top.
 */
export function StatPicker({
  classId,
  backgroundId,
  initial,
  onConfirm,
  footer,
}: {
  classId: string;
  backgroundId: string;
  initial?: Record<Ability, number>;
  onConfirm: (base: Record<Ability, number>) => void;
  footer?: React.ReactNode;
}) {
  const recommended = defaultBase(classId);
  const [base, setBase] = useState<Record<Ability, number>>(initial ?? recommended);
  const left = POINT_BUY_BUDGET - pointsSpent(base);
  const final = abilityScores(classId, backgroundId, base);
  const costUp = (v: number) => (v >= POINT_BUY_MAX ? Infinity : POINT_BUY_COST[v + 1] - POINT_BUY_COST[v]);
  const bump = (ab: Ability, d: number) => setBase((b) => ({ ...b, [ab]: b[ab] + d }));
  const isDefault = ABILITIES.every((ab) => base[ab] === recommended[ab]);

  return (
    <div className="fill">
      <p className="line">
        Points left: <b className={left === 0 ? "ok" : ""}>{left}</b> of {POINT_BUY_BUDGET}
        {!isDefault && (
          <>
            {" · "}
            <button className="linkbtn" type="button" onClick={() => setBase(recommended)}>
              Reset to recommended
            </button>
          </>
        )}
      </p>
      <div className="pb-grid">
        {ABILITIES.map((ab) => {
          const bonus = final[ab] - base[ab];
          return (
            <div key={ab} className="pb-row">
              <span className="pb-name">{ABILITY_NAMES[ab]}</span>
              <button type="button" className="pb-btn" aria-label={`Lower ${ABILITY_NAMES[ab]}`} disabled={base[ab] <= POINT_BUY_MIN} onClick={() => bump(ab, -1)}>
                −
              </button>
              <span className="pb-val">{base[ab]}</span>
              <button type="button" className="pb-btn" aria-label={`Raise ${ABILITY_NAMES[ab]}`} disabled={costUp(base[ab]) > left} onClick={() => bump(ab, 1)}>
                +
              </button>
              <span className="pb-final">
                {bonus > 0 ? <span className="pb-bonus">+{bonus} </span> : null}{final[ab]} <span className="dim">{signed(abilityMod(final[ab]))}</span>
              </span>
            </div>
          );
        })}
      </div>
      <p className="dim">
        Each score is 8 to 15 before bonuses; 14 and 15 cost extra. Your background adds +2 and +1 to two of its abilities.
      </p>
      <div className="sticky-confirm">
        <button className="btn" type="button" onClick={() => onConfirm(base)}>
          {left > 0 ? `Next (${left} point${left === 1 ? "" : "s"} unspent)` : "Next"}
        </button>
        {footer && <div className="bar-back">{footer}</div>}
      </div>
    </div>
  );
}
