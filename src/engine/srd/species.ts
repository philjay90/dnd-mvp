/**
 * The six peoples of the world. Each one is a re-skin of an SRD 5.2.1 species
 * (CC-BY-4.0): the numbers and rules underneath are unchanged, only the names
 * and flavour are new.
 *
 *   Human    = SRD Human        Facer   = SRD Elf
 *   Augment  = SRD Dwarf        Heavy   = SRD Goliath
 *   Scrapper = SRD Orc          Rigged  = SRD Dragonborn
 *
 * Dropped as too odd for this world: Halfling, Gnome, Tiefling.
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
  /** The SRD species whose rules this uses. */
  rules: string;
  blurb: string;
  /** What they look like, for the builder. */
  looks: string;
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
    id: "human",
    name: "Human",
    rules: "Human",
    blurb: "Flesh and blood, nothing added. Adaptable and stubborn. Gets an extra skill and an extra feat.",
    speed: 30,
    darkvision: 0,
    looks: "Ordinary people, sun-browned and rain-soaked, in patched clothes with maybe one cheap gadget.",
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
    id: "facer",
    name: "Facer",
    rules: "Elf",
    blurb: "A machine built with a human face. Thinks fast, never sleeps, and is not always sure what it feels.",
    speed: 30,
    darkvision: 60,
    looks: "A person-shaped machine with a lifelike human face. Up close: thin seams at the jaw and temples, a jointed metal neck, eyes that blink a little too evenly.",
    size: "Medium",
    skill: "perception",
    traits: [
      { name: "Firewalled Mind", text: "Advantage on saves against being charmed or hijacked." },
      { name: "Sensor Suite", text: "Proficiency in Perception." },
      { name: "Standby Mode", text: "A long rest takes only 4 hours of low-power standby." },
      { name: "Low-light Optics", text: "See in dim light and darkness out to 60 ft." },
    ],
    variantLabel: "Build line",
    variants: [
      { id: "night", name: "Night-ops model", note: "Optics see 120 ft in the dark, can project a guiding light" },
      { id: "scholar", name: "Archive model", note: "One extra Codebreaker trick (a handy utility hack)" },
      { id: "courier", name: "Courier model", note: "Speed 35 ft", speed: 35 },
    ],
  },
  {
    id: "augment",
    name: "Augment",
    rules: "Dwarf",
    blurb: "Part human, part replacement parts. Filtered lungs, plated bones, eyes that see in the dark.",
    speed: 30,
    darkvision: 120,
    looks: "Human, with parts swapped out: a glowing cyber eye, a metal arm or jaw, plating under the skin and a breathing filter at the throat.",
    size: "Medium",
    hpPerLevel: 1,
    traits: [
      { name: "Toxin Filters", text: "Resistance to poison damage; advantage on saves against being poisoned." },
      { name: "Plated Frame", text: "+1 hit point per level." },
      { name: "Seismic Sense", text: "Briefly feel movement through the ground and walls." },
      { name: "Night Eyes", text: "See in the dark out to 120 ft." },
    ],
  },
  {
    id: "heavy",
    name: "Heavy",
    rules: "Goliath",
    blurb: "Gene-tuned for hard labour: huge, strong, and built to carry what machines can't.",
    looks: "Head and shoulders above everyone, slabs of muscle, thick neck, hands like shovels. Often a faded factory barcode tattooed on the arm.",
    speed: 35,
    darkvision: 0,
    size: "Medium",
    traits: [
      { name: "Tuned Genes", text: "A built-in edge you can use a few times per long rest." },
      { name: "Powerful Build", text: "Advantage to break free of grabs; carry loads like a much larger creature." },
    ],
    variantLabel: "Gene tuning",
    variants: [
      { id: "sprint", name: "Sprinter", note: "A short burst of impossible speed" },
      { id: "furnace", name: "Furnace", note: "Hits burn with extra fire damage" },
      { id: "cryo", name: "Cryo", note: "Cold hits that slow a foe" },
      { id: "breaker", name: "Breaker", note: "Knock a foe flat on a hit" },
      { id: "dense", name: "Dense", note: "Shrug off some damage you take" },
      { id: "static", name: "Static", note: "Shock back anyone who hits you" },
    ],
  },
  {
    id: "scrapper",
    name: "Scrapper",
    rules: "Orc",
    blurb: "Raised in the slums under the war machines. Tough, fierce, and refuses to stay down.",
    looks: "Wiry and weathered, old burn scars and scrapes, scavenged goggles or scarf, eyes adjusted to tunnels and dark alleys.",
    speed: 30,
    darkvision: 120,
    size: "Medium",
    traits: [
      { name: "Adrenaline Rush", text: "Dash as a bonus action and gain temporary hit points." },
      { name: "Won't Stay Down", text: "Once per long rest, drop to 1 HP instead of 0." },
      { name: "Tunnel Eyes", text: "See in the dark out to 120 ft." },
    ],
  },
  {
    id: "rigged",
    name: "Rigged",
    rules: "Dragonborn",
    blurb: "Rebuilt as a living weapon, with an emitter wired into the chest and armour plating under the skin.",
    looks: "Armour plates show through the skin, a weapon emitter glows in the chest, and the jaw or arms are often metal. Hard to mistake for anything else.",
    speed: 30,
    darkvision: 60,
    size: "Medium",
    traits: [
      { name: "Built-in Emitter", text: "Blast your weapon's energy in a cone (1d10 at level 3, Dex save halves). Uses = proficiency bonus per long rest." },
      { name: "Hardened Plating", text: "Resistance to your weapon's damage type." },
      { name: "Targeting Optics", text: "See in dim light and darkness out to 60 ft." },
    ],
    variantLabel: "Emitter type",
    variants: [
      { id: "flame", name: "Flamer", note: "Fire" },
      { id: "arc", name: "Arc", note: "Lightning" },
      { id: "acid", name: "Corroder", note: "Acid" },
      { id: "cryo", name: "Cryo", note: "Cold" },
      { id: "toxin", name: "Gas", note: "Poison" },
    ],
  },
];

export function getSpecies(id: string): Species {
  const s = SPECIES.find((x) => x.id === id);
  if (!s) throw new Error(`Unknown species: ${id}`);
  return s;
}
