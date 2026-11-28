/**
 * AI companions: game-controlled characters that fill empty party seats.
 *
 * For now they are driven by simple personality rules (free and instant);
 * when AI adventures arrive, Claude can give them dialogue, but the engine
 * still makes their decisions.
 */
import type { CharacterChoices } from "./character";

export type Personality = "bold" | "cautious" | "curious" | "kind" | "greedy" | "sly";

export interface Companion {
  id: string;
  choices: CharacterChoices;
  personality: Personality;
  bio: string;
}

export const PERSONALITY_TEXT: Record<Personality, string> = {
  bold: "Charges in first and asks questions never.",
  cautious: "Checks for traps. Then checks again.",
  curious: "Must open every door and read every book.",
  kind: "Helps strangers, heals friends, spares enemies.",
  greedy: "Follows the gold.",
  sly: "Prefers a clever trick to a fair fight.",
};

export const COMPANIONS: Companion[] = [
  { id: "brick", personality: "bold", bio: "A Heavy harbour loader turned exo soldier who thinks every problem is a door to kick.",
    choices: { name: "Brick", speciesId: "heavy", variantId: "dense", classId: "fighter", backgroundId: "soldier", look: { build: 4, age: 2, skin: "brown", hair: "bald", hairColor: "black", face: "scar", expression: "stern", colour: "olive" } } },
  { id: "sefa", personality: "kind", bio: "A slum clinic medic who patches up anyone, from either side of the war.",
    choices: { name: "Linh", speciesId: "human", classId: "cleric", backgroundId: "acolyte", look: { build: 2, age: 2, skin: "dark", hair: "long", hairColor: "black", face: "clean", expression: "calm", colour: "white" } } },
  { id: "tick", personality: "sly", bio: "A Scrapper canal kid with an alibi for everything.",
    choices: { name: "Tick", speciesId: "scrapper", classId: "rogue", backgroundId: "criminal", look: { build: 1, age: 0, skin: "sunburnt", hair: "messy", hairColor: "blond", face: "goggles", expression: "grin", colour: "ochre" } } },
  { id: "ada", personality: "curious", bio: "A Facer who walked out of a station lab and wants to know why she was built.",
    choices: { name: "Ada", speciesId: "facer", variantId: "scholar", classId: "wizard", backgroundId: "sage", look: { build: 1, age: 1, skin: "synthetic", hair: "short", hairColor: "white", face: "clean", expression: "blank", colour: "navy" } } },
  { id: "dagny", personality: "cautious", bio: "An Augment veteran with more replacement parts than original ones.",
    choices: { name: "Dagny", speciesId: "augment", classId: "fighter", backgroundId: "soldier", look: { build: 3, age: 3, skin: "fair", hair: "braids", hairColor: "auburn", face: "eye", expression: "determined", colour: "rust" } } },
  { id: "rook", personality: "greedy", bio: "A smuggler with debts on the ground and in orbit.",
    choices: { name: "Rook", speciesId: "human", classId: "rogue", backgroundId: "criminal", look: { build: 1, age: 1, skin: "olive", hair: "undercut", hairColor: "brown", face: "stubble", expression: "sly", colour: "black" } } },
  { id: "vell", personality: "curious", bio: "A retired care unit that never stopped caring, and never stops asking questions.",
    choices: { name: "Vell", speciesId: "facer", variantId: "courier", classId: "cleric", backgroundId: "sage", look: { build: 2, age: 3, skin: "synthetic", hair: "hood", hairColor: "grey", face: "clean", expression: "calm", colour: "orange" } } },
  { id: "jax", personality: "bold", bio: "A Rigged ex-conscript who hacks with one hand and burns with the other.",
    choices: { name: "Kiet", speciesId: "rigged", variantId: "flame", classId: "wizard", backgroundId: "soldier", look: { build: 3, age: 2, skin: "pale", hair: "short", hairColor: "black", face: "jaw", expression: "stern", colour: "rust" } } },
];

export function getCompanion(id: string): Companion | undefined {
  return COMPANIONS.find((c) => c.id === id);
}

/** Pre-painted portrait for each companion (public/portraits). */
export function companionPortrait(id: string): string {
  return `/portraits/${id}.png`;
}
