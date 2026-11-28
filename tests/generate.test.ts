import { describe, expect, it } from "vitest";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { aiChecks, GeneratedSchema, toModule } from "../src/lib/generate";
import { validateModule } from "../src/engine/adventure";

const o = (text: string, goto: string, extra: Record<string, unknown> = {}) => ({
  text, goto, damage: null, damage_to: null, heal: null, gold: null, set_flag: null, rest: null, ...extra,
});
const c = (id: string, goto: string, extra: Record<string, unknown> = {}) => ({
  id, label: id, tags: ["bold"], class_only: null, requires_flag: null,
  check_kind: null, check_dc: null, check_who: null, success: o("ok", goto), failure: null, ...extra,
});
const ending = (id: string, kind: string) => ({ id, title: id, image_description: "x", lighting: "y", text: "t", ending: kind, choices: [], fight: null });

const sample = {
  title: "Test", blurb: "b", start: "a",
  scenes: [
    { id: "a", title: "A", image_description: "a dusty scrapyard", lighting: "night", text: "t", ending: null, fight: null,
      choices: [
        c("look", "boss", { check_kind: "perception", check_dc: 12, check_who: "best", success: o("found", "boss", { set_flag: "clue" }), failure: o("ouch", "boss", { damage: "1d6", damage_to: "roller" }) }),
        c("go", "rats"),
        c("sneak", "boss", { class_only: "rogue" }),
      ] },
    { id: "rats", title: "Rats", image_description: "a sewer", lighting: "dark", text: "t", ending: null, choices: [],
      fight: { enemies: [{ monster: "scav_drone", name: "Sewer Drone", count: 6, boss: false }], win: o("won", "boss", { rest: "short" }), lose: o("lost", "lose"), flee: null } },
    { id: "boss", title: "Boss", image_description: "a throne room", lighting: "torchlit", text: "t", ending: null, fight: null,
      choices: [c("fight", "throne", { check_kind: "save:dex", check_dc: 13, check_who: "all", failure: o("lost", "throne", { damage: "2d6" }) }), c("talk", "win", { requires_flag: "clue" }), c("run", "flee")] },
    { id: "throne", title: "Throne", image_description: "a throne room", lighting: "torchlit", text: "t", ending: null, choices: [],
      fight: { enemies: [{ monster: "loader_mech", name: "The Usurper", count: 1, boss: true }, { monster: "raider", name: "Guard", count: 4, boss: false }], win: o("won", "win"), lose: o("lost", "lose"), flee: o("ran", "flee") } },
    ending("win", "victory"), ending("flee", "neutral"), ending("lose", "defeat"),
  ],
};

describe("AI adventure conversion", () => {
  it("the output schema converts to a JSON schema", () => {
    expect(() => zodOutputFormat(GeneratedSchema)).not.toThrow();
  });
  it("parses and converts a generated adventure into a valid module", () => {
    const g = GeneratedSchema.parse(sample);
    const m = toModule(g, "ai-test");
    expect(validateModule(m)).toEqual([]);
    expect(m.scenes[0].choices[0].check).toEqual({ kind: "perception", dc: 12, who: "best" });
    expect(m.scenes[0].choices[0].failure!.effects).toMatchObject({ damage: "1d6", damageTo: "roller" });
    expect(m.scenes[2].choices[0].failure!.effects!.damageTo).toBe("party");
    expect(m.scenes[0].art).toBe("/art/yard.png");
    const rats = m.scenes.find((x) => x.id === "rats")!;
    expect(rats.fight!.enemies[0]).toMatchObject({ monster: "scav_drone", name: "Sewer Drone", count: 6 });
    expect(rats.fight!.win.effects!.rest).toBe("short");
    expect(m.scenes.find((x) => x.id === "throne")!.fight!.enemies[0].boss).toBe(true);
    expect(m.maxTurns).toBe(14);
    expect(aiChecks(m)).toEqual([]);
  });
  it("catches a generated adventure that breaks the rules", () => {
    const bad = structuredClone(sample);
    bad.scenes[2].choices[0].success.goto = "nowhere";
    expect(validateModule(toModule(GeneratedSchema.parse(bad), "x")).length).toBeGreaterThan(0);
  });
});
