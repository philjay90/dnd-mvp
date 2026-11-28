import { describe, expect, it } from "vitest";
import { makeRng, roll, rollD20, seedFrom } from "../src/engine/dice";
import { buildCharacter, abilityScores, PREMADES, InvalidCharacter } from "../src/engine/character";
import { SPECIES } from "../src/engine/srd/species";
import { CLASSES } from "../src/engine/srd/classes";
import { BACKGROUNDS } from "../src/engine/srd/backgrounds";

describe("dice", () => {
  it("is repeatable from the same seed", () => {
    const a = makeRng(seedFrom("game:1"));
    const b = makeRng(seedFrom("game:1"));
    expect([1, 2, 3, 4, 5].map(() => roll(a, "2d6+3").total)).toEqual([1, 2, 3, 4, 5].map(() => roll(b, "2d6+3").total));
  });
  it("stays in range over many rolls", () => {
    const r = makeRng(42);
    for (let i = 0; i < 5000; i++) {
      const x = roll(r, "1d20").total;
      expect(x).toBeGreaterThanOrEqual(1);
      expect(x).toBeLessThanOrEqual(20);
    }
  });
  it("hits every face of a d20 roughly evenly", () => {
    const r = makeRng(7);
    const counts = new Array(21).fill(0);
    for (let i = 0; i < 20000; i++) counts[roll(r, "d20").total]++;
    for (let f = 1; f <= 20; f++) expect(counts[f]).toBeGreaterThan(800);
  });
  it("advantage keeps the higher roll", () => {
    const r = makeRng(1);
    for (let i = 0; i < 100; i++) {
      const { rolls, kept } = rollD20(r, "advantage");
      expect(kept).toBe(Math.max(...rolls));
    }
  });
  it("rejects nonsense", () => {
    expect(() => roll(makeRng(1), "lots of dice")).toThrow();
  });
});

describe("character builder", () => {
  it("builds every species x class x background combination", () => {
    for (const s of SPECIES)
      for (const c of CLASSES)
        for (const b of BACKGROUNDS) {
          const sheet = buildCharacter({ name: "Test", speciesId: s.id, variantId: s.variants?.[0].id, classId: c.id, backgroundId: b.id });
          expect(sheet.level).toBe(3);
          expect(sheet.proficiency).toBe(2);
          expect(sheet.maxHp).toBeGreaterThan(10);
          expect(sheet.ac).toBeGreaterThanOrEqual(10);
          const total = Object.values(sheet.scores).reduce((a, b) => a + b, 0);
          expect(total).toBe(15 + 14 + 13 + 12 + 10 + 8 + 3);
        }
  });

  it("applies the background bonus to the class's preferred abilities", () => {
    // Fighter + Soldier: Str 15+2, Con 14+1.
    expect(abilityScores("fighter", "soldier")).toMatchObject({ str: 17, con: 15, dex: 13 });
    // Wizard + Sage: Int 15+2, Con 14+1.
    expect(abilityScores("wizard", "sage")).toMatchObject({ int: 17, con: 15 });
  });

  it("computes the Scrapper Exo premade correctly", () => {
    const s = buildCharacter(PREMADES[0]);
    // HP: 10 + 6 + 6 + 3 x Con mod(+2) = 28. AC: exo plating 16 + Hardened Frame 1 = 17.
    expect(s.maxHp).toBe(28);
    expect(s.ac).toBe(17);
    expect(s.attacks[0]).toMatchObject({ name: "Shock Maul", toHit: 5, damage: "2d6+3" });
  });

  it("gives the Augment +1 HP per level and the human Tough", () => {
    const dwarf = buildCharacter({ name: "Durn", speciesId: "augment", classId: "cleric", backgroundId: "acolyte" });
    // Cleric d8: 8 + 5 + 5 + 3 x Con(+2) + 3 (Augment) = 27
    expect(dwarf.maxHp).toBe(27);
    const human = buildCharacter({ name: "Ann", speciesId: "human", classId: "cleric", backgroundId: "acolyte" });
    // 24 + 6 (Tough)
    expect(human.maxHp).toBe(30);
  });

  it("gives the rogue expertise and sneak attack", () => {
    const s = buildCharacter(PREMADES[1]);
    const stealth = s.skills.find((x) => x.id === "stealth")!;
    expect(stealth.expertise).toBe(true);
    expect(stealth.bonus).toBe(s.mods.dex + 4);
    expect(s.features.some((f) => f.name === "Sneak Attack")).toBe(true);
  });

  it("computes spell save DC for casters", () => {
    const s = buildCharacter(PREMADES[3]);
    expect(s.spellcasting?.saveDc).toBe(8 + 2 + s.mods.int);
  });

  it("requires a variant for species that have them", () => {
    expect(() => buildCharacter({ name: "Vex", speciesId: "rigged", classId: "rogue", backgroundId: "criminal" })).toThrow(InvalidCharacter);
  });

  it("rejects bad names and ids", () => {
    expect(() => buildCharacter({ ...PREMADES[0], name: "x" })).toThrow(InvalidCharacter);
    expect(() => buildCharacter({ ...PREMADES[0], name: "<script>" })).toThrow(InvalidCharacter);
    expect(() => buildCharacter({ ...PREMADES[0], classId: "bard" })).toThrow(InvalidCharacter);
  });
});

import { COMPANIONS } from "../src/engine/companions";
describe("companions", () => {
  it("are all valid characters with unique ids", () => {
    for (const c of COMPANIONS) expect(() => buildCharacter(c.choices)).not.toThrow();
    expect(new Set(COMPANIONS.map((c) => c.id)).size).toBe(COMPANIONS.length);
  });
  it("cover all four classes", () => {
    expect(new Set(COMPANIONS.map((c) => c.choices.classId))).toEqual(new Set(["fighter", "rogue", "cleric", "wizard"]));
  });
});

import { defaultBase, pointsSpent, POINT_BUY_BUDGET } from "../src/engine/character";
describe("point buy", () => {
  it("the standard array is a legal 27-point buy", () => {
    expect(pointsSpent(defaultBase("fighter"))).toBe(POINT_BUY_BUDGET);
  });
  it("accepts custom scores and moves the background bonus to the best score", () => {
    const base = { str: 8, dex: 15, con: 14, int: 10, wis: 12, cha: 10 }; // 0+9+7+2+4+2 = 24
    const s = buildCharacter({ ...PREMADES[0], base }); // Exo + Conscript (str/dex/con)
    expect(s.scores.dex).toBe(17);
    expect(s.scores.con).toBe(15);
    expect(s.scores.str).toBe(8);
  });
  it("rejects over-budget or out-of-range scores", () => {
    expect(() => buildCharacter({ ...PREMADES[0], base: { str: 15, dex: 15, con: 15, int: 10, wis: 8, cha: 8 } })).toThrow(InvalidCharacter);
    expect(() => buildCharacter({ ...PREMADES[0], base: { str: 16, dex: 8, con: 8, int: 8, wis: 8, cha: 8 } })).toThrow(InvalidCharacter);
  });
});
