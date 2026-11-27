/**
 * The 4 MVP classes at level 3, from SRD 5.2.1 (CC-BY-4.0). The SRD has one
 * subclass per class, which is the one each character gets at level 3.
 *
 * Simplifications for the MVP (flagged for Phil):
 * - Starting gear is fixed per class (no gear shopping).
 * - Skills are picked for the player from a priority list.
 * - Spell lists are a fixed starter set; curated choice comes later.
 *
 * TODO(rules-check): verify level-3 feature list against SRD 5.2.1.
 */
import type { Ability, SkillId } from "./core";

export type ArmorKind = "none" | "light" | "medium" | "heavy";

export interface Attack {
  name: string;
  ability: Ability | "finesse";
  damage: string; // dice, without modifier
  damageType: string;
  /** Cantrips add no ability modifier to damage unless a feature says so. */
  addModToDamage: boolean;
  range?: string;
  spell?: boolean;
}

export interface CharacterClass {
  id: string;
  name: string;
  blurb: string;
  hitDie: number;
  saves: [Ability, Ability];
  /** Ability priority used to place the standard array and background bonus. */
  priority: Ability[];
  skillChoices: number;
  skillPriority: SkillId[];
  armor: { name: string; kind: ArmorKind; base: number; dexCap: number | null; shield: boolean };
  /** Flat AC bonus from a fighting style etc. */
  acBonus?: number;
  attacks: Attack[];
  subclass: { name: string; text: string };
  features: { name: string; text: string }[];
  spellcasting?: {
    ability: Ability;
    cantrips: string[];
    prepared: string[];
    slots: { level: number; count: number }[];
  };
  /** Combat role hint for the auto-combat engine (later milestone). */
  role: "front" | "skirmish" | "support" | "artillery";
}

export const CLASSES: CharacterClass[] = [
  {
    id: "fighter",
    name: "Fighter",
    blurb: "Heavy armour, big weapon, hard to put down. The simplest class to play.",
    hitDie: 10,
    saves: ["str", "con"],
    priority: ["str", "con", "dex", "wis", "cha", "int"],
    skillChoices: 2,
    skillPriority: ["perception", "athletics", "survival", "intimidation", "insight", "acrobatics"],
    armor: { name: "Chain Mail", kind: "heavy", base: 16, dexCap: 0, shield: false },
    acBonus: 1,
    attacks: [
      { name: "Greatsword", ability: "str", damage: "2d6", damageType: "slashing", addModToDamage: true },
      { name: "Javelin", ability: "str", damage: "1d6", damageType: "piercing", addModToDamage: true, range: "30/120 ft" },
    ],
    subclass: { name: "Champion", text: "Improved Critical: your weapon attacks score a critical hit on a 19 or 20." },
    features: [
      { name: "Fighting Style: Defense", text: "+1 AC while wearing armour." },
      { name: "Second Wind", text: "Bonus action: regain 1d10 + 3 HP. Uses: 2 per long rest (1 back on a short rest)." },
      { name: "Action Surge", text: "Once per short rest, take one extra action." },
      { name: "Tactical Mind", text: "Spend a Second Wind use to add 1d10 to a failed ability check." },
      { name: "Weapon Mastery", text: "Use the mastery property of three weapon kinds." },
    ],
    role: "front",
  },
  {
    id: "rogue",
    name: "Rogue",
    blurb: "Stealth, skills and one deadly strike per turn. Opens locks and secrets.",
    hitDie: 8,
    saves: ["dex", "int"],
    priority: ["dex", "con", "wis", "int", "cha", "str"],
    skillChoices: 4,
    skillPriority: ["stealth", "perception", "acrobatics", "investigation", "deception", "sleight_of_hand", "insight", "persuasion", "athletics"],
    armor: { name: "Leather Armor", kind: "light", base: 11, dexCap: null, shield: false },
    attacks: [
      { name: "Rapier", ability: "finesse", damage: "1d8", damageType: "piercing", addModToDamage: true },
      { name: "Shortbow", ability: "dex", damage: "1d6", damageType: "piercing", addModToDamage: true, range: "80/320 ft" },
    ],
    subclass: { name: "Thief", text: "Fast Hands and Second-Story Work: use objects as a bonus action and climb at full speed." },
    features: [
      { name: "Sneak Attack", text: "Once per turn, +2d6 damage when you have advantage or an ally is next to your target." },
      { name: "Expertise", text: "Double proficiency in two skills." },
      { name: "Cunning Action", text: "Dash, Disengage or Hide as a bonus action." },
      { name: "Steady Aim", text: "Give up moving to gain advantage on your next attack." },
      { name: "Thieves' Cant", text: "A secret language of the underworld." },
      { name: "Weapon Mastery", text: "Use the mastery property of two weapon kinds." },
    ],
    role: "skirmish",
  },
  {
    id: "cleric",
    name: "Cleric",
    blurb: "Divine magic in armour. Heals the party and smites the undead.",
    hitDie: 8,
    saves: ["wis", "cha"],
    priority: ["wis", "con", "str", "dex", "cha", "int"],
    skillChoices: 2,
    skillPriority: ["medicine", "insight", "persuasion", "history", "religion"],
    armor: { name: "Chain Shirt + Shield", kind: "medium", base: 13, dexCap: 2, shield: true },
    attacks: [
      { name: "Mace", ability: "str", damage: "1d6", damageType: "bludgeoning", addModToDamage: true },
      { name: "Sacred Flame", ability: "wis", damage: "1d8", damageType: "radiant", addModToDamage: false, range: "60 ft (Dex save)", spell: true },
    ],
    subclass: { name: "Life Domain", text: "Disciple of Life: healing spells restore extra HP. Preserve Life: Channel Divinity to heal the party." },
    features: [
      { name: "Divine Order: Protector", text: "Training with martial weapons and heavy armour." },
      { name: "Channel Divinity", text: "2 uses per short/long rest: Divine Spark (heal or harm 1d8 + Wis) or Turn Undead." },
    ],
    spellcasting: {
      ability: "wis",
      cantrips: ["Guidance", "Sacred Flame", "Spare the Dying"],
      prepared: ["Bless", "Cure Wounds", "Healing Word", "Shield of Faith", "Guiding Bolt", "Spiritual Weapon", "Aid", "Lesser Restoration"],
      slots: [{ level: 1, count: 4 }, { level: 2, count: 2 }],
    },
    role: "support",
  },
  {
    id: "wizard",
    name: "Wizard",
    blurb: "Fragile but powerful. Fireballs later, magic missiles now.",
    hitDie: 6,
    saves: ["int", "wis"],
    priority: ["int", "con", "dex", "wis", "cha", "str"],
    skillChoices: 2,
    skillPriority: ["arcana", "investigation", "history", "insight", "medicine", "nature", "religion"],
    armor: { name: "No armour", kind: "none", base: 10, dexCap: null, shield: false },
    attacks: [
      { name: "Fire Bolt", ability: "int", damage: "1d10", damageType: "fire", addModToDamage: false, range: "120 ft", spell: true },
      { name: "Quarterstaff", ability: "str", damage: "1d6", damageType: "bludgeoning", addModToDamage: true },
    ],
    subclass: { name: "Evoker", text: "Potent Cantrip: your damaging cantrips still deal half damage when they miss or are saved against." },
    features: [
      { name: "Arcane Recovery", text: "Once a day on a short rest, recover spell slots." },
      { name: "Ritual Adept", text: "Cast ritual spells from your spellbook without preparing them." },
      { name: "Scholar", text: "Expertise in one knowledge skill (Arcana)." },
    ],
    spellcasting: {
      ability: "int",
      cantrips: ["Fire Bolt", "Light", "Ray of Frost"],
      prepared: ["Magic Missile", "Shield", "Sleep", "Burning Hands", "Misty Step", "Scorching Ray"],
      slots: [{ level: 1, count: 4 }, { level: 2, count: 2 }],
    },
    role: "artillery",
  },
];

export function getClass(id: string): CharacterClass {
  const c = CLASSES.find((x) => x.id === id);
  if (!c) throw new Error(`Unknown class: ${id}`);
  return c;
}
