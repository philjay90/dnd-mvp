import { describe, expect, it } from "vitest";
import { cleanLook, defaultLook, portraitPrompt } from "../src/engine/looks";
import { COMPANIONS } from "../src/engine/companions";

const augment = { name: "Thalia", speciesId: "augment", classId: "cleric", backgroundId: "acolyte" };

describe("character looks", () => {
  it("throws away unknown values from the browser and keeps good ones", () => {
    const l = cleanLook({ build: 9, age: 1, skin: "<script>", hair: "braids", colour: "rust" }, augment);
    expect(l.build).toBe(defaultLook(augment).build);
    expect(l.age).toBe(1);
    expect(l.skin).toBe(defaultLook(augment).skin);
    expect(l.hair).toBe("braids");
    expect(l.colour).toBe("rust");
  });
  it("builds a portrait prompt from species, class and look", () => {
    const p = portraitPrompt({ ...augment, look: { ...defaultLook(augment), hair: "long", hairColor: "dyed" } });
    expect(p).toMatch(/^head and shoulders portrait of a cyborg field medic/);
    expect(p).toContain("dyed teal long hair");
    expect(p).toContain("nanite injector");
  });
  it("uses 'an' before vowels and never leaks rules names", () => {
    const p = portraitPrompt({ name: "E", speciesId: "facer", classId: "wizard", backgroundId: "sage" });
    expect(p).toContain("an android hacker");
    expect(p).not.toMatch(/wizard|elf|cleric|fighter|rogue/i);
  });
  it("every companion has a valid look", () => {
    for (const c of COMPANIONS) expect(cleanLook(c.choices.look, c.choices)).toEqual(c.choices.look);
  });
});
