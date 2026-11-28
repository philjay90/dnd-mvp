import { describe, expect, it } from "vitest";
import { CLASSES } from "../src/engine/srd/classes";
import { SPECIES } from "../src/engine/srd/species";
import { BACKGROUNDS, FEATS } from "../src/engine/srd/backgrounds";
import { MONSTERS } from "../src/engine/srd/monsters";
import { PLANS } from "../src/engine/combat";
import { COMPANIONS } from "../src/engine/companions";
import { PREMADES } from "../src/engine/character";
import { DEAD_SIGNAL } from "../src/engine/modules/dead-signal";
import { TUTORIAL } from "../src/engine/modules/tutorial";

/** Everything a player can read, minus internal ids and the rules-source notes. */
function visibleText(x: unknown): string[] {
  if (typeof x === "string") return [x];
  if (Array.isArray(x)) return x.flatMap(visibleText);
  if (x && typeof x === "object")
    return Object.entries(x).flatMap(([k, v]) =>
      ["id", "classId", "speciesId", "variantId", "backgroundId", "classOnly", "monster", "rules", "feat", "kind", "goto", "art", "start"].includes(k) ? [] : visibleText(v),
    );
  return [];
}

const FANTASY = /\b(spells?|magic|wizard|cleric|fighter|rogue|elf|elves|dwarf|orc|goliath|dragon\w*|tiefling|halfling|gnome|divine|holy|undead|skeleton|zombie|goblin|ogre|wight|tavern|sword|bow|gold)\b/i;

describe("sci-fi theme", () => {
  it("shows no fantasy words to players", () => {
    const all = visibleText([CLASSES, SPECIES, BACKGROUNDS, FEATS, MONSTERS, PLANS, COMPANIONS, PREMADES, DEAD_SIGNAL, TUTORIAL]);
    expect(all.filter((t) => FANTASY.test(t))).toEqual([]);
  });
});
