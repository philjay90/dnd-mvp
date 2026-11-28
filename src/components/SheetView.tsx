import type { CharacterSheet } from "@/engine/character";
import { ABILITIES, ABILITY_NAMES, signed } from "@/engine/srd/core";

export function SheetView({ sheet, scars = 0 }: { sheet: CharacterSheet; scars?: number }) {
  return (
    <div>
      <p>
        {sheet.species.variant ? `${sheet.species.variant} ` : ""}
        {sheet.species.name} {sheet.className} ({sheet.subclass}), level {sheet.level}. {sheet.background}.
      </p>
      <div className="stats">
        <div className="stat">HP<b>{sheet.maxHp}</b></div>
        <div className="stat">AC<b>{sheet.ac}</b></div>
        <div className="stat">INIT<b>{signed(sheet.initiative)}</b></div>
      </div>
      <div className="stats">
        {ABILITIES.map((a) => (
          <div className="stat" key={a} title={ABILITY_NAMES[a]}>
            {a.toUpperCase()}
            <b>{sheet.scores[a]} ({signed(sheet.mods[a])})</b>
          </div>
        ))}
      </div>
      {scars > 0 && (
        <p className="error">
          Scars: {scars} from being knocked out. Each costs 1 max HP in adventures (−{Math.min(5, scars)} now).
        </p>
      )}

      <h2>Attacks</h2>
      {sheet.attacks.map((a) => (
        <p className="feature" key={a.name}>
          <b>{a.name}</b> {signed(a.toHit)} to hit, {a.damage} {a.damageType}
          {a.range ? ` (${a.range})` : ""}
        </p>
      ))}

      {sheet.spellcasting && (
        <>
          <h2>{sheet.classId === "cleric" ? "Nanite programs" : "Hacks"}</h2>
          <p className="dim">
            Save DC {sheet.spellcasting.saveDc}, attack {signed(sheet.spellcasting.attack)}. Charge cells:{" "}
            {sheet.spellcasting.slots.map((s) => `${s.count}x level ${s.level}`).join(", ")}.
          </p>
          <p>Always on: {sheet.spellcasting.cantrips.join(", ")}</p>
          <p>Loaded: {sheet.spellcasting.prepared.join(", ")}</p>
        </>
      )}

      <h2>Skills</h2>
      <div className="kv">
        {sheet.skills
          .filter((s) => s.proficient)
          .flatMap((s) => [
            <span key={s.id}>{s.name}{s.expertise ? " *" : ""}</span>,
            <span key={s.id + "b"}>{signed(s.bonus)}</span>,
          ])}
      </div>
      <p className="dim">* expertise. Passive Perception {sheet.passivePerception}. Speed {sheet.speed} ft.
        {sheet.darkvision ? ` Darkvision ${sheet.darkvision} ft.` : ""} Armour: {sheet.armorName}.</p>

      <h2>Features</h2>
      {sheet.features.map((f) => (
        <p className="feature" key={f.source + f.name}>
          <b>{f.name}</b> <span className="dim">({f.source})</span> {f.text}
        </p>
      ))}
    </div>
  );
}
