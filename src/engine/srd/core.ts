/**
 * Core rules data from the System Reference Document 5.2.1 (SRD 5.2.1),
 * Wizards of the Coast, licensed CC-BY-4.0. See /ATTRIBUTION.md.
 */

export const ABILITIES = ["str", "dex", "con", "int", "wis", "cha"] as const;
export type Ability = (typeof ABILITIES)[number];

export const ABILITY_NAMES: Record<Ability, string> = {
  str: "Strength",
  dex: "Dexterity",
  con: "Constitution",
  int: "Intelligence",
  wis: "Wisdom",
  cha: "Charisma",
};

export const STANDARD_ARRAY = [15, 14, 13, 12, 10, 8] as const;

/** Skill ids are the SRD ones; two display names fit the world better: Arcana is "Tech", Religion is "Faiths". */
export const SKILLS = {
  acrobatics: { name: "Acrobatics", ability: "dex" },
  animal_handling: { name: "Animal Handling", ability: "wis" },
  arcana: { name: "Tech", ability: "int" },
  athletics: { name: "Athletics", ability: "str" },
  deception: { name: "Deception", ability: "cha" },
  history: { name: "History", ability: "int" },
  insight: { name: "Insight", ability: "wis" },
  intimidation: { name: "Intimidation", ability: "cha" },
  investigation: { name: "Investigation", ability: "int" },
  medicine: { name: "Medicine", ability: "wis" },
  nature: { name: "Nature", ability: "int" },
  perception: { name: "Perception", ability: "wis" },
  performance: { name: "Performance", ability: "cha" },
  persuasion: { name: "Persuasion", ability: "cha" },
  religion: { name: "Faiths", ability: "int" },
  sleight_of_hand: { name: "Sleight of Hand", ability: "dex" },
  stealth: { name: "Stealth", ability: "dex" },
  survival: { name: "Survival", ability: "wis" },
} as const satisfies Record<string, { name: string; ability: Ability }>;
export type SkillId = keyof typeof SKILLS;

export function abilityMod(score: number): number {
  return Math.floor((score - 10) / 2);
}

export function proficiencyBonus(level: number): number {
  return 2 + Math.floor((level - 1) / 4);
}

export function signed(n: number): string {
  return n >= 0 ? `+${n}` : `${n}`;
}
