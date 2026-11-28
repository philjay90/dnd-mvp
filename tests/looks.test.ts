import { describe, expect, it } from "vitest";
import { cleanLook, defaultLook, portraitPrompt } from "../src/engine/looks";
import { COMPANIONS } from "../src/engine/companions";

const dwarf = { name: "Thalia", speciesId: "dwarf", classId: "cleric", backgroundId: "acolyte" };

describe("character looks", () => {
  it("throws away unknown values from the browser and keeps good ones", () => {
    const l = cleanLook({ build: 9, age: 1, skin: "<script>", hair: "braids", colour: "violet" }, dwarf);
    expect(l.build).toBe(defaultLook(dwarf).build);
    expect(l.age).toBe(1);
    expect(l.skin).toBe(defaultLook(dwarf).skin);
    expect(l.hair).toBe("braids");
    expect(l.colour).toBe("violet");
  });
  it("builds a portrait prompt from species, class and look", () => {
    const p = portraitPrompt({ ...dwarf, look: { ...defaultLook(dwarf), hair: "long", hairColor: "red" } });
    expect(p).toMatch(/^head and shoulders portrait of a dwarf cleric/);
    expect(p).toContain("fiery red long flowing hair");
    expect(p).toContain("holy vestments");
  });
  it("uses 'an' before vowels and skips hair for dragonborn", () => {
    expect(portraitPrompt({ name: "E", speciesId: "elf", classId: "wizard", backgroundId: "sage" })).toContain("an elf wizard");
    expect(portraitPrompt({ name: "K", speciesId: "dragonborn", variantId: "red", classId: "wizard", backgroundId: "sage" })).not.toContain("brown short hair");
  });
  it("every companion has a valid look", () => {
    for (const c of COMPANIONS) expect(cleanLook(c.choices.look, c.choices)).toEqual(c.choices.look);
  });
});
