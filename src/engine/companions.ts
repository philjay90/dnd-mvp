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
  { id: "gorrim", personality: "bold", bio: "A goliath sellsword who thinks every problem is a door to kick.",
    choices: { name: "Gorrim", speciesId: "goliath", variantId: "stone", classId: "fighter", backgroundId: "soldier", look: { build: 4, age: 2, skin: "grey", hair: "bald", hairColor: "black", face: "scar", expression: "stern", colour: "crimson" } } },
  { id: "sefa", personality: "kind", bio: "A soft-spoken human healer who still believes in everyone.",
    choices: { name: "Sefa", speciesId: "human", classId: "cleric", backgroundId: "acolyte", look: { build: 2, age: 2, skin: "dark", hair: "long", hairColor: "black", face: "clean", expression: "calm", colour: "white" } } },
  { id: "nimble", personality: "sly", bio: "A gnome pickpocket with an alibi for everything.",
    choices: { name: "Nimble", speciesId: "gnome", variantId: "forest", classId: "rogue", backgroundId: "criminal", look: { build: 1, age: 1, skin: "fair", hair: "wild", hairColor: "blond", face: "clean", expression: "grin", colour: "ochre" } } },
  { id: "ashka", personality: "curious", bio: "A tiefling scholar chasing a half-read prophecy.",
    choices: { name: "Ashka", speciesId: "tiefling", variantId: "infernal", classId: "wizard", backgroundId: "sage", look: { build: 1, age: 2, skin: "red", hair: "long", hairColor: "black", face: "clean", expression: "sly", colour: "violet" } } },
  { id: "dagny", personality: "cautious", bio: "A dwarf veteran who has seen what happens to the reckless.",
    choices: { name: "Dagny", speciesId: "dwarf", classId: "fighter", backgroundId: "soldier", look: { build: 3, age: 3, skin: "fair", hair: "braids", hairColor: "auburn", face: "tattoo", expression: "determined", colour: "blue" } } },
  { id: "rook", personality: "greedy", bio: "A halfling treasure hunter with debts in three cities.",
    choices: { name: "Rook", speciesId: "halfling", classId: "rogue", backgroundId: "criminal", look: { build: 1, age: 1, skin: "olive", hair: "short", hairColor: "brown", face: "stubble", expression: "grin", colour: "green" } } },
  { id: "vaelith", personality: "curious", bio: "A wood elf priest who talks to old trees and older gods.",
    choices: { name: "Vaelith", speciesId: "elf", variantId: "wood", classId: "cleric", backgroundId: "sage", look: { build: 1, age: 3, skin: "brown", hair: "long", hairColor: "white", face: "clean", expression: "calm", colour: "green" } } },
  { id: "kerrax", personality: "bold", bio: "A dragonborn battle-mage who solves things with fire.",
    choices: { name: "Kerrax", speciesId: "dragonborn", variantId: "red", classId: "wizard", backgroundId: "soldier", look: { build: 3, age: 2, skin: "red", hair: "bald", hairColor: "black", face: "clean", expression: "stern", colour: "black" } } },
];

export function getCompanion(id: string): Companion | undefined {
  return COMPANIONS.find((c) => c.id === id);
}

/** Pre-painted portrait for each companion (public/portraits). */
export function companionPortrait(id: string): string {
  return `/portraits/${id}.png`;
}
