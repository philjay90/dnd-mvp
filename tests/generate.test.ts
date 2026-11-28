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
const f = (text: string, extra: Record<string, unknown> = {}) => ({
  text, journal_kind: null, journal_text: null, set_flag: null, item: null, gold: null, edge: null, damage: null, close_topic: false, ...extra,
});
const p = (id: string, extra: Record<string, unknown> = {}) => ({
  id, label: id, check_kind: null, check_dc: null, requires_flag: null, hidden: null, risky: false, success: f("found it"), failure: null, ...extra,
});
const none = { look: [], talk_npc: null, talk: [] };
const ending = (id: string, kind: string) => ({ id, title: id, image_description: "x", lighting: "y", text: "t", ending: kind, choices: [], fight: null, ...none });

const sample = {
  title: "Test", blurb: "b", start: "a",
  items: [{ id: "medkit", name: "Medkit", text: "Heals 5 HP.", heal: 5, edge: null }],
  scenes: [
    { id: "a", title: "A", image_description: "a dusty scrapyard", lighting: "night", text: "t", ending: null, fight: null,
      look: [
        p("crates", { check_kind: "perception", check_dc: 12, success: f("a medkit", { item: "medkit" }), failure: f("nothing") }),
        p("wires", { risky: true, check_kind: "arcana", check_dc: 13, success: f("the trick", { journal_kind: "clue", journal_text: "Dodge left.", edge: "save:dex" }), failure: f("zap", { damage: "1d4" }) }),
      ],
      talk_npc: "Old Mo",
      talk: [p("history", { success: f("long ago...", { journal_kind: "lore", journal_text: "The yard was a depot." }) })],
      choices: [
        c("look", "boss", { check_kind: "perception", check_dc: 12, check_who: "best", success: o("found", "boss", { set_flag: "clue" }), failure: o("ouch", "boss", { damage: "1d6", damage_to: "roller" }) }),
        c("go", "rats"),
        c("sneak", "boss", { class_only: "rogue" }),
      ] },
    { id: "rats", title: "Rats", image_description: "a sewer", lighting: "dark", text: "t", ending: null, choices: [], ...none,
      fight: { enemies: [{ monster: "scav_drone", name: "Sewer Drone", count: 6, boss: false }], win: o("won", "boss", { rest: "short" }), lose: o("lost", "lose"), flee: null } },
    { id: "boss", title: "Boss", image_description: "a throne room", lighting: "torchlit", text: "t", ending: null, fight: null,
      look: [p("throne", { hidden: 13, success: f("a secret door", { set_flag: "door" }) })], talk_npc: null, talk: [],
      choices: [c("fight", "throne", { check_kind: "save:dex", check_dc: 13, check_who: "all", failure: o("lost", "throne", { damage: "2d6" }) }), c("talk", "win", { requires_flag: "clue" }), c("run", "flee"), c("door", "win", { requires_flag: "door" })] },
    { id: "throne", title: "Throne", image_description: "a throne room", lighting: "torchlit", text: "t", ending: null, choices: [], ...none,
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
    const a = m.scenes[0];
    expect(a.look![0]).toMatchObject({ check: { kind: "perception", dc: 12 }, success: { item: "medkit" } });
    expect(a.look![1].failure!.damage).toBe("1d4");
    expect(a.talk).toMatchObject({ npc: "Old Mo", topics: [{ id: "history", success: { journal: { kind: "lore" } } }] });
    expect(a.talk!.topics[0].check).toBeUndefined();
    expect(m.items).toEqual([{ id: "medkit", name: "Medkit", text: "Heals 5 HP.", use: { heal: 5 } }]);
    expect(m.scenes.find((x) => x.id === "boss")!.look![0].hidden).toBe(13);
  });
  it("rejects AI adventures without look spots, or with clues that lead nowhere", () => {
    const bad = structuredClone(sample);
    bad.scenes[2].look = [];
    bad.scenes[0].talk[0].success = f("x", { journal_kind: "clue", journal_text: "a clue" });
    const errs = aiChecks(toModule(GeneratedSchema.parse(bad), "x"));
    expect(errs.some((e) => e.includes("look spots"))).toBe(true);
    expect(errs.some((e) => e.includes("leads nowhere"))).toBe(true);
  });
  it("catches a generated adventure that breaks the rules", () => {
    const bad = structuredClone(sample);
    bad.scenes[2].choices[0].success.goto = "nowhere";
    expect(validateModule(toModule(GeneratedSchema.parse(bad), "x")).length).toBeGreaterThan(0);
  });
});
