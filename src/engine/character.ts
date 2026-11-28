/**
 * Character builder. A character is stored as its CHOICES only; the full sheet
 * is always rebuilt from the choices by this function. That keeps one source of
 * truth: fix a rule here and every saved character picks it up.
 */
import {
  ABILITIES,
  type Ability,
  type SkillId,
  SKILLS,
  STANDARD_ARRAY,
  abilityMod,
  proficiencyBonus,
} from "./srd/core";
import { getSpecies } from "./srd/species";
import { getClass } from "./srd/classes";
import { getBackground, FEATS } from "./srd/backgrounds";

export const MVP_LEVEL = 3;

export interface CharacterChoices {
  name: string;
  speciesId: string;
  variantId?: string;
  classId: string;
  backgroundId: string;
  /**
   * Ability scores before the background bonus, bought with the 2024 point-buy
   * rules (27 points, each 8-15). Missing = the standard array, placed by class.
   */
  base?: Record<Ability, number>;
  /** Portrait options (see looks.ts). Doesn't affect the rules. */
  look?: import("./looks").Look;
}

export interface CharacterSheet {
  name: string;
  level: number;
  species: { id: string; name: string; variant?: string };
  className: string;
  classId: string;
  subclass: string;
  background: string;
  scores: Record<Ability, number>;
  mods: Record<Ability, number>;
  proficiency: number;
  maxHp: number;
  ac: number;
  armorName: string;
  initiative: number;
  speed: number;
  darkvision: number;
  passivePerception: number;
  saves: Record<Ability, { bonus: number; proficient: boolean }>;
  skills: { id: SkillId; name: string; bonus: number; proficient: boolean; expertise: boolean }[];
  attacks: { name: string; toHit: number; damage: string; damageType: string; range?: string; spell: boolean }[];
  features: { name: string; text: string; source: string }[];
  spellcasting?: {
    ability: Ability;
    saveDc: number;
    attack: number;
    cantrips: string[];
    prepared: string[];
    slots: { level: number; count: number }[];
  };
  role: string;
}

export class InvalidCharacter extends Error {}

const NAME_RE = /^[\p{L}\p{M}' .-]{2,30}$/u;

export function validateChoices(c: CharacterChoices): void {
  const name = c.name?.trim() ?? "";
  if (!NAME_RE.test(name)) {
    throw new InvalidCharacter("Name must be 2-30 letters (spaces, apostrophes and hyphens are fine).");
  }
  let species;
  try {
    species = getSpecies(c.speciesId);
    getClass(c.classId);
    getBackground(c.backgroundId);
  } catch (e) {
    throw new InvalidCharacter((e as Error).message);
  }
  if (species.variants) {
    if (!c.variantId || !species.variants.some((v) => v.id === c.variantId)) {
      throw new InvalidCharacter(`Pick a ${species.variantLabel?.toLowerCase() ?? "variant"} for your ${species.name}.`);
    }
  } else if (c.variantId) {
    throw new InvalidCharacter(`${species.name} has no variants.`);
  }
  if (c.base !== undefined) validateBase(c.base);
}

/** Point buy (SRD 5.2.1): 27 points; a score of 8 costs 0, up to 15 for 9. TODO(rules-check). */
export const POINT_BUY_BUDGET = 27;
export const POINT_BUY_COST: Record<number, number> = { 8: 0, 9: 1, 10: 2, 11: 3, 12: 4, 13: 5, 14: 7, 15: 9 };
export const POINT_BUY_MIN = 8;
export const POINT_BUY_MAX = 15;

export function pointsSpent(base: Record<Ability, number>): number {
  return ABILITIES.reduce((n, ab) => n + (POINT_BUY_COST[base[ab]] ?? Infinity), 0);
}

/** The standard array placed by the class's priorities (the default, and a legal point buy). */
export function defaultBase(classId: string): Record<Ability, number> {
  const scores = {} as Record<Ability, number>;
  getClass(classId).priority.forEach((ab, i) => (scores[ab] = STANDARD_ARRAY[i]));
  return scores;
}

/** Throws unless every score is a whole number 8-15 and the total cost is within 27 points. */
export function validateBase(base: unknown): asserts base is Record<Ability, number> {
  const b = base as Record<string, unknown>;
  if (!b || typeof b !== "object") throw new InvalidCharacter("Ability scores are missing.");
  for (const ab of ABILITIES) {
    const v = b[ab];
    if (!Number.isInteger(v) || (v as number) < POINT_BUY_MIN || (v as number) > POINT_BUY_MAX) {
      throw new InvalidCharacter(`Each ability score must be between ${POINT_BUY_MIN} and ${POINT_BUY_MAX} before bonuses.`);
    }
  }
  if (pointsSpent(b as Record<Ability, number>) > POINT_BUY_BUDGET) {
    throw new InvalidCharacter(`Those scores cost more than ${POINT_BUY_BUDGET} points.`);
  }
}

/** Base scores (point buy, or the standard array by class), then the background's +2/+1. */
export function abilityScores(classId: string, backgroundId: string, base?: Record<Ability, number>): Record<Ability, number> {
  const cls = getClass(classId);
  const bg = getBackground(backgroundId);
  const scores = { ...(base ?? defaultBase(classId)) };
  // +2 to the background ability you scored highest, +1 to the next (ties go to what the class wants most).
  const ordered = [...bg.abilities].sort((a, b) => scores[b] - scores[a] || cls.priority.indexOf(a) - cls.priority.indexOf(b));
  scores[ordered[0]] += 2;
  scores[ordered[1]] += 1;
  for (const ab of ABILITIES) scores[ab] = Math.min(scores[ab], 20);
  return scores;
}

export function buildCharacter(choices: CharacterChoices): CharacterSheet {
  validateChoices(choices);
  const species = getSpecies(choices.speciesId);
  const variant = species.variants?.find((v) => v.id === choices.variantId);
  const cls = getClass(choices.classId);
  const bg = getBackground(choices.backgroundId);
  const level = MVP_LEVEL;
  const prof = proficiencyBonus(level);

  const scores = abilityScores(cls.id, bg.id, choices.base);
  const mods = Object.fromEntries(ABILITIES.map((a) => [a, abilityMod(scores[a])])) as Record<Ability, number>;

  // Feats: background feat + species feat (Human).
  const feats = [bg.feat, species.originFeat].filter(Boolean) as string[];

  // Hit points: max die at level 1, then the fixed average per level.
  const avg = cls.hitDie / 2 + 1;
  let maxHp = cls.hitDie + avg * (level - 1) + mods.con * level;
  maxHp += (species.hpPerLevel ?? 0) * level;
  if (feats.includes("tough")) maxHp += 2 * level;

  // Armour class.
  const dexPart = cls.armor.dexCap === null ? mods.dex : Math.min(mods.dex, cls.armor.dexCap);
  const ac = cls.armor.base + dexPart + (cls.armor.shield ? 2 : 0) + (cls.acBonus ?? 0);

  // Skills: background first, then species, then class picks from its priority list.
  const proficient = new Set<SkillId>([...bg.skills]);
  if (species.skill) proficient.add(species.skill);
  let picked = 0;
  for (const s of cls.skillPriority) {
    if (picked >= cls.skillChoices) break;
    if (!proficient.has(s)) {
      proficient.add(s);
      picked++;
    }
  }
  const expertise = new Set<SkillId>();
  if (cls.id === "rogue") {
    for (const s of ["stealth", "perception", "sleight_of_hand", "acrobatics"] as SkillId[]) {
      if (expertise.size < 2 && proficient.has(s)) expertise.add(s);
    }
  }
  if (cls.id === "wizard") {
    proficient.add("arcana");
    expertise.add("arcana");
  }

  const skills = (Object.keys(SKILLS) as SkillId[]).map((id) => {
    const isProf = proficient.has(id);
    const isExp = expertise.has(id);
    return {
      id,
      name: SKILLS[id].name,
      proficient: isProf,
      expertise: isExp,
      bonus: mods[SKILLS[id].ability] + (isExp ? prof * 2 : isProf ? prof : 0),
    };
  });

  const saves = Object.fromEntries(
    ABILITIES.map((a) => {
      const p = cls.saves.includes(a);
      return [a, { proficient: p, bonus: mods[a] + (p ? prof : 0) }];
    }),
  ) as CharacterSheet["saves"];

  const attacks = cls.attacks.map((atk) => {
    const ab: Ability = atk.ability === "finesse" ? (mods.dex >= mods.str ? "dex" : "str") : atk.ability;
    const dmgMod = atk.addModToDamage ? mods[ab] : 0;
    return {
      name: atk.name,
      toHit: mods[ab] + prof,
      damage: dmgMod === 0 ? atk.damage : `${atk.damage}${dmgMod > 0 ? "+" : ""}${dmgMod}`,
      damageType: atk.damageType,
      range: atk.range,
      spell: !!atk.spell,
    };
  });

  const features = [
    ...species.traits.map((t) => ({ ...t, source: species.name })),
    ...(variant ? [{ name: `${species.variantLabel}: ${variant.name}`, text: variant.note, source: species.name }] : []),
    { name: cls.subclass.name, text: cls.subclass.text, source: `${cls.name} subclass` },
    ...cls.features.map((f) => ({ ...f, source: cls.name })),
    ...feats.map((f) => ({ name: FEATS[f].name, text: FEATS[f].text, source: "Feat" })),
  ];

  const passivePerception = 10 + skills.find((s) => s.id === "perception")!.bonus;
  const darkvision = choices.variantId === "night" ? 120 : species.darkvision;

  return {
    name: choices.name.trim(),
    level,
    species: { id: species.id, name: species.name, variant: variant?.name },
    className: cls.name,
    classId: cls.id,
    subclass: cls.subclass.name,
    background: bg.name,
    scores,
    mods,
    proficiency: prof,
    maxHp,
    ac,
    armorName: cls.armor.name,
    initiative: mods.dex + (feats.includes("alert") ? prof : 0),
    speed: variant?.speed ?? species.speed,
    darkvision,
    passivePerception,
    saves,
    skills,
    attacks,
    features,
    spellcasting: cls.spellcasting && {
      ...cls.spellcasting,
      saveDc: 8 + prof + mods[cls.spellcasting.ability],
      attack: prof + mods[cls.spellcasting.ability],
    },
    role: cls.role,
  };
}

/** Quick-pick characters for players who don't want to build one. */
export const PREMADES: (CharacterChoices & { tagline: string })[] = [
  { name: "Brakka", speciesId: "scrapper", classId: "fighter", backgroundId: "soldier", tagline: "Scrapper Exo. Stands in front, refuses to fall." },
  { name: "Wren", speciesId: "human", classId: "rogue", backgroundId: "criminal", tagline: "Human Runner. Locks, cameras and a knife in the dark." },
  { name: "Thalia", speciesId: "augment", classId: "cleric", backgroundId: "acolyte", tagline: "Augment Mender. Patches friends up, shuts machines down." },
  { name: "Ilyas", speciesId: "facer", variantId: "scholar", classId: "wizard", backgroundId: "sage", tagline: "Facer Codebreaker. Fragile, clever, explosive." },
];
