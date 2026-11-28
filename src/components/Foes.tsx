/**
 * Every foe with its health, shown right above the plans. The one the party is
 * working on sits first and stays pinned to the top of the screen while you
 * scroll, until it falls.
 */
export function EnemyStatus({ enemies, target }: { enemies: { key?: string; name: string; hp: number; maxHp: number }[]; target?: string }) {
  const focus = enemies.find((e) => e.key && e.key === target && e.hp > 0);
  const row = (e: (typeof enemies)[number], pinned = false) => {
    const pct = Math.round((100 * e.hp) / e.maxHp);
    return (
      <div key={(pinned ? "pin-" : "") + (e.key ?? e.name)} className={`foe${e.hp === 0 ? " down" : ""}${e === focus ? " target" : ""}`}>
        <span className="foe-name">{e === focus ? "▶ " : ""}{e.name}</span>
        <span className="hpbar" aria-hidden="true">
          <span style={{ width: `${pct}%` }} className={pct <= 25 ? "low" : pct <= 50 ? "mid" : undefined} />
        </span>
        <span className="foe-hp">{e.hp === 0 ? "DOWN" : `${e.hp}/${e.maxHp}`}</span>
      </div>
    );
  };
  return (
    <>
      {focus && (
        <div className="foe-pin" aria-label="Current target">
          <span className="foe-pin-label">Fighting</span>
          {row(focus, true)}
        </div>
      )}
      <div className="foes" aria-label="Enemies">
        {enemies.filter((e) => e !== focus).map((e) => row(e))}
      </div>
    </>
  );
}

