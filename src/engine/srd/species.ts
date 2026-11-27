/**
 * The 9 species in SRD 5.2.1 (CC-BY-4.0). Traits are summarised for play;
 * the engine only uses the numeric fields. Text marked as a summary, not the
 * SRD wording.
 *
 * TODO(rules-check): verify trait details against SRD 5.2.1 pp. 83-87.
 */
import type { SkillId } from "./core";

export interface SpeciesVariant {
  id: string;
  name: string;
  note: string;
  speed?: number;
}

export interface Species {
  id: string;
  name: string;
  blurb: string;
  speed: number;
  darkvision: number;
  size: "Small" | "Medium" | "Small or Medium";
  /** Extra hit points per level (Dwarven Toughness). */
  hpPerLevel?: number;
  /** Skill proficiency the species grants by default (we pick it for the player). */
  skill?: SkillId;
  /** Origin feat granted by the species (Human: Versatile). */
  originFeat?: string;
  traits: { name: string; text: string }[];
  variantLabel?: string;
  variants?: SpeciesVariant[];
}

export const SPECIES: Species[] = [
  {
    id: "dragonborn",
    name: "Dragonborn",
    blurb: "Proud dragon-blooded folk who breathe elemental fire, frost or worse.",
    speed: 30,
    darkvision: 60,
    size: "Medium",
    traits: [
      { name: "Breath Weapon", text: "Exhale a blast of your ancestry's energy (1d10 at level 3, Dex save halves). Uses = proficiency bonus per long rest." },
      { name: "Damage Resistance", text: "Resistance to your ancestry's damage type." },
      { name: "Darkvision", text: "See in dim light and darkness out to 60 ft." },
    ],
    variantLabel: "Draconic ancestry",
    variants: [
      { id: "black", name: "Black", note: "Acid" },
      { id: "blue", name: "Blue", note: "Lightning" },
      { id: "brass", name: "Brass", note: "Fire" },
      { id: "bronze", name: "Bronze", note: "Lightning" },
      { id: "copper", name: "Copper", note: "Acid" },
      { id: "gold", name: "Gold", note: "Fire" },
      { id: "green", name: "Green", note: "Poison" },
      { id: "red", name: "Red", note: "Fire" },
      { id: "silver", name: "Silver", note: "Cold" },
      { id: "white", name: "White", note: "Cold" },
    ],
  },
  {
    id: "dwarf",
    name: "Dwarf",
    blurb: "Stout, stubborn and hard to kill. Sees far in the dark.",
    speed: 30,
    darkvision: 120,
    size: "Medium",
    hpPerLevel: 1,
    traits: [
      { name: "Dwarven Resilience", text: "Resistance to poison damage; advantage on saves against being poisoned." },
      { name: "Dwarven Toughness", text: "+1 hit point per level." },
      { name: "Stonecunning", text: "Briefly gain tremorsense to sense through stone." },
      { name: "Darkvision", text: "120 ft." },
    ],
  },
  {
    id: "elf",
    name: "Elf",
    blurb: "Long-lived, keen-eyed folk touched by the magic of the Feywild.",
    speed: 30,
    darkvision: 60,
    size: "Medium",
    skill: "perception",
    traits: [
      { name: "Fey Ancestry", text: "Advantage on saves against being charmed." },
      { name: "Keen Senses", text: "Proficiency in Perception." },
      { name: "Trance", text: "A long rest takes only 4 hours of meditation." },
      { name: "Darkvision", text: "60 ft." },
    ],
    variantLabel: "Elven lineage",
    variants: [
      { id: "drow", name: "Drow", note: "Darkvision 120 ft, Dancing Lights" },
      { id: "high", name: "High Elf", note: "Extra wizard cantrip (Prestidigitation)" },
      { id: "wood", name: "Wood Elf", note: "Speed 35 ft, Druidcraft", speed: 35 },
    ],
  },
  {
    id: "gnome",
    name: "Gnome",
    blurb: "Small, clever and curious, with a mind that resists magic.",
    speed: 30,
    darkvision: 60,
    size: "Small",
    traits: [
      { name: "Gnomish Cunning", text: "Advantage on Int, Wis and Cha saving throws." },
      { name: "Darkvision", text: "60 ft." },
    ],
    variantLabel: "Gnomish lineage",
    variants: [
      { id: "forest", name: "Forest Gnome", note: "Minor Illusion, speak with small animals" },
      { id: "rock", name: "Rock Gnome", note: "Mending, tinker clockwork toys" },
    ],
  },
  {
    id: "goliath",
    name: "Goliath",
    blurb: "Towering mountain folk with the blood of giants.",
    speed: 35,
    darkvision: 0,
    size: "Medium",
    traits: [
      { name: "Giant Ancestry", text: "A giant-born power you can use a few times per long rest." },
      { name: "Powerful Build", text: "Advantage to end being grappled; carry like a Large creature." },
    ],
    variantLabel: "Giant ancestry",
    variants: [
      { id: "cloud", name: "Cloud", note: "Short teleport" },
      { id: "fire", name: "Fire", note: "Extra fire damage on a hit" },
      { id: "frost", name: "Frost", note: "Cold damage and slow on a hit" },
      { id: "hill", name: "Hill", note: "Knock a foe prone on a hit" },
      { id: "stone", name: "Stone", note: "Reduce damage you take" },
      { id: "storm", name: "Storm", note: "Thunder damage back at an attacker" },
    ],
  },
  {
    id: "halfling",
    name: "Halfling",
    blurb: "Small, nimble and annoyingly lucky.",
    speed: 30,
    darkvision: 0,
    size: "Small",
    skill: "stealth",
    traits: [
      { name: "Luck", text: "Reroll a natural 1 on a d20 test." },
      { name: "Brave", text: "Advantage on saves against being frightened." },
      { name: "Halfling Nimbleness", text: "Move through the space of larger creatures." },
      { name: "Naturally Stealthy", text: "Hide behind creatures larger than you." },
    ],
  },
  {
    id: "human",
    name: "Human",
    blurb: "Adaptable and ambitious. Gets an extra skill and an extra feat.",
    speed: 30,
    darkvision: 0,
    size: "Small or Medium",
    skill: "insight",
    originFeat: "tough",
    traits: [
      { name: "Resourceful", text: "Gain Heroic Inspiration after each long rest." },
      { name: "Skillful", text: "Proficiency in one extra skill (we give you Insight)." },
      { name: "Versatile", text: "An extra origin feat (we give you Tough)." },
    ],
  },
  {
    id: "orc",
    name: "Orc",
    blurb: "Fierce and relentless. Refuses to go down.",
    speed: 30,
    darkvision: 120,
    size: "Medium",
    traits: [
      { name: "Adrenaline Rush", text: "Dash as a bonus action and gain temporary hit points." },
      { name: "Relentless Endurance", text: "Once per long rest, drop to 1 HP instead of 0." },
      { name: "Darkvision", text: "120 ft." },
    ],
  },
  {
    id: "tiefling",
    name: "Tiefling",
    blurb: "Marked by a fiendish legacy, with innate magic to match.",
    speed: 30,
    darkvision: 60,
    size: "Small or Medium",
    traits: [
      { name: "Fiendish Legacy", text: "Resistance and innate spells from your legacy." },
      { name: "Otherworldly Presence", text: "You know the Thaumaturgy cantrip." },
      { name: "Darkvision", text: "60 ft." },
    ],
    variantLabel: "Fiendish legacy",
    variants: [
      { id: "abyssal", name: "Abyssal", note: "Poison resistance, Poison Spray" },
      { id: "chthonic", name: "Chthonic", note: "Necrotic resistance, Chill Touch" },
      { id: "infernal", name: "Infernal", note: "Fire resistance, Fire Bolt" },
    ],
  },
];

export function getSpecies(id: string): Species {
  const s = SPECIES.find((x) => x.id === id);
  if (!s) throw new Error(`Unknown species: ${id}`);
  return s;
}
