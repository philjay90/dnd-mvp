/**
 * The 4 classes at level 3. Each one runs on an SRD 5.2.1 class (CC-BY-4.0)
 * with its numbers unchanged; only the names and flavour fit the world.
 * The internal ids stay the SRD ones because the rules engine keys on them:
 *
 *   fighter = Exo          rogue  = Runner
 *   cleric  = Mender       wizard = Codebreaker
 *
 * "Spells" are hacks and nanite programs; "spell slots" are charge cells.
 * Dropped as too odd for this world: Bard, Druid, Monk, Paladin, Sorcerer,
 * Warlock. Ranger (as a Scout) may come later.
 *
 * Simplifications for the MVP (flagged for Phil):
 * - Starting gear is fixed per class (no gear shopping).
 * - Skills are picked for the player from a priority list.
 * - Hack lists are a fixed starter set; curated choice comes later.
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
  /** What they look like and carry, for the builder. */
  looks: string;
  /** How they play, in one line. */
  plays: string;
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
    name: "Exo",
    blurb: "A soldier in a bolted-on exoskeleton. Big gun, heavy plating, hard to put down. The simplest class to play.",
    looks: "A scratched powered exoskeleton bolted over armour plates, a shock maul on the back and a slug pistol at the hip. You hear them coming.",
    plays: "Front line. Hits hard, soaks damage, patches itself up. Easy to play.",
    hitDie: 10,
    saves: ["str", "con"],
    priority: ["str", "con", "dex", "wis", "cha", "int"],
    skillChoices: 2,
    skillPriority: ["perception", "athletics", "survival", "intimidation", "insight", "acrobatics"],
    armor: { name: "Exo Frame (heavy plating)", kind: "heavy", base: 16, dexCap: 0, shield: false },
    acBonus: 1,
    attacks: [
      { name: "Shock Maul", ability: "str", damage: "2d6", damageType: "bludgeoning", addModToDamage: true },
      { name: "Slug Pistol", ability: "str", damage: "1d6", damageType: "piercing", addModToDamage: true, range: "30/120 ft" },
    ],
    subclass: { name: "Vanguard", text: "Targeting Assist: your weapon attacks score a critical hit on a 19 or 20." },
    features: [
      { name: "Hardened Frame", text: "+1 AC while wearing armour." },
      { name: "Frame Repair", text: "Bonus action: the frame patches you up for 1d10 + 3 HP. Uses: 2 per long rest (1 back on a short rest)." },
      { name: "Overdrive", text: "Once per short rest, push the servos and take one extra action." },
      { name: "Combat Readout", text: "Spend a Frame Repair use to add 1d10 to a failed ability check." },
      { name: "Weapon Mastery", text: "Use the special tricks of three weapon kinds." },
    ],
    role: "front",
  },
  {
    id: "rogue",
    name: "Runner",
    blurb: "Smuggler, infiltrator, lock-cracker. Stealth, skills and one deadly strike per turn.",
    looks: "A patched padded jacket full of pockets, a scarf over the face, a mono-knife and a needle gun. Easy to forget, which is the point.",
    plays: "Sneaky and skilled. Picks locks, spots traps, lands one big surprise hit.",
    hitDie: 8,
    saves: ["dex", "int"],
    priority: ["dex", "con", "wis", "int", "cha", "str"],
    skillChoices: 4,
    skillPriority: ["stealth", "perception", "acrobatics", "investigation", "deception", "sleight_of_hand", "insight", "persuasion", "athletics"],
    armor: { name: "Padded Jacket", kind: "light", base: 11, dexCap: null, shield: false },
    attacks: [
      { name: "Mono-knife", ability: "finesse", damage: "1d8", damageType: "piercing", addModToDamage: true },
      { name: "Needle Gun", ability: "dex", damage: "1d6", damageType: "piercing", addModToDamage: true, range: "80/320 ft" },
    ],
    subclass: { name: "Smuggler", text: "Fast Hands and Climber: use gear as a bonus action and climb at full speed." },
    features: [
      { name: "Sneak Attack", text: "Once per turn, +2d6 damage when you have the edge or an ally is next to your target." },
      { name: "Expertise", text: "Double proficiency in two skills." },
      { name: "Quick Moves", text: "Dash, Disengage or Hide as a bonus action." },
      { name: "Steady Aim", text: "Give up moving to gain advantage on your next attack." },
      { name: "Street Code", text: "A secret hand-and-slang language of the slums." },
      { name: "Weapon Mastery", text: "Use the special tricks of two weapon kinds." },
    ],
    role: "skirmish",
  },
  {
    id: "cleric",
    name: "Mender",
    blurb: "Field medic with a pack of healing nanites. Keeps the crew standing and jams hostile machines.",
    looks: "An armoured vest with a faded medical cross, a nanite injector pack on the back, a stun baton and a riot shield.",
    plays: "Support. Heals and steadies the crew, and can still hold the line.",
    hitDie: 8,
    saves: ["wis", "cha"],
    priority: ["wis", "con", "str", "dex", "cha", "int"],
    skillChoices: 2,
    skillPriority: ["medicine", "insight", "persuasion", "history", "religion"],
    armor: { name: "Armoured Vest + Riot Shield", kind: "medium", base: 13, dexCap: 2, shield: true },
    attacks: [
      { name: "Stun Baton", ability: "str", damage: "1d6", damageType: "bludgeoning", addModToDamage: true },
      { name: "Nanite Sting", ability: "wis", damage: "1d8", damageType: "radiant", addModToDamage: false, range: "60 ft (Dex save)", spell: true },
    ],
    subclass: { name: "Trauma Medic", text: "Field Surgeon: healing programs restore extra HP. Mass Patch: a Nanite Burst can heal the whole crew." },
    features: [
      { name: "Combat Medic", text: "Training with heavy weapons and heavy armour." },
      { name: "Nanite Burst", text: "2 uses per short/long rest: a cloud of nanites that heals or harms 1d8 + Wis, or jams nearby machines." },
    ],
    spellcasting: {
      ability: "wis",
      cantrips: ["Coaching", "Nanite Sting", "Stabilise"],
      prepared: ["Combat Stims", "Patch Up", "Remote Revive", "Shield Field", "Marker Flare", "Guard Drone", "Booster Shot", "Purge Toxins"],
      slots: [{ level: 1, count: 4 }, { level: 2, count: 2 }],
    },
    role: "support",
  },
  {
    id: "wizard",
    name: "Codebreaker",
    blurb: "Fragile but dangerous. Hacks drones, doors and weapons, and fries what can't be hacked.",
    looks: "A hooded work jacket trailing cables, a wrist terminal, a headset over one ear and no armour at all. Usually staring at a screen.",
    plays: "Fragile but powerful. Fries enemies from range and hacks the world around you.",
    hitDie: 6,
    saves: ["int", "wis"],
    priority: ["int", "con", "dex", "wis", "cha", "str"],
    skillChoices: 2,
    skillPriority: ["arcana", "investigation", "history", "insight", "medicine", "nature", "religion"],
    armor: { name: "No armour", kind: "none", base: 10, dexCap: null, shield: false },
    attacks: [
      { name: "Overload", ability: "int", damage: "1d10", damageType: "lightning", addModToDamage: false, range: "120 ft", spell: true },
      { name: "Shock Rod", ability: "str", damage: "1d6", damageType: "bludgeoning", addModToDamage: true },
    ],
    subclass: { name: "Breaker", text: "Overclock: your damaging tricks still deal half damage when they miss or are dodged." },
    features: [
      { name: "Cell Recharge", text: "Once a day on a short rest, recharge spent charge cells." },
      { name: "Background Scripts", text: "Run slow utility hacks without loading them first." },
      { name: "Systems Expert", text: "Expertise in Tech." },
    ],
    spellcasting: {
      ability: "int",
      cantrips: ["Overload", "Floodlight", "Freeze Signal"],
      prepared: ["Seeker Darts", "Deflector", "Spoof", "Arc Burst", "Glitch Step", "Triple Arc"],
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
