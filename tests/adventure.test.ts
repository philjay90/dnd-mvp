import { describe, expect, it } from "vitest";
import { buildCharacter, PREMADES } from "../src/engine/character";
import { COMPANIONS } from "../src/engine/companions";
import { choicesFor, getScene, newState, optionsFor, resolveTurn, validateModule, type Seat, type AdventureModule } from "../src/engine/adventure";
import { DROWNED_BELL } from "../src/engine/modules/drowned-bell";

const seats: Seat[] = [
  { id: "u:phil", sheet: buildCharacter(PREMADES[1]) }, // rogue
  ...COMPANIONS.slice(0, 3).map((c) => ({ id: `c:${c.id}`, sheet: buildCharacter(c.choices), personality: c.personality })),
];

describe("adventure format", () => {
  it("the sample adventure is valid", () => {
    expect(validateModule(DROWNED_BELL)).toEqual([]);
  });
  it("catches broken modules", () => {
    const bad: AdventureModule = structuredClone(DROWNED_BELL);
    bad.scenes[0].choices[0].success.goto = "nowhere";
    bad.scenes[1].choices[1].check!.dc = 40;
    delete bad.scenes[2].choices[0].failure;
    const errs = validateModule(bad);
    expect(errs.some((e) => e.includes("missing scene nowhere"))).toBe(true);
    expect(errs.some((e) => e.includes("DC out of range"))).toBe(true);
    expect(errs.some((e) => e.includes("no failure outcome"))).toBe(true);
  });
});

describe("turn engine", () => {
  it("shows class-only choices only to that class", () => {
    const state = newState(DROWNED_BELL, seats);
    const scene = getScene(DROWNED_BELL, "tavern");
    expect(choicesFor(scene, state, seats[0]).map((c) => c.id)).toContain("pocket");
    expect(choicesFor(scene, state, seats[1]).map((c) => c.id)).not.toContain("pocket");
  });

  it("is deterministic for the same seed", () => {
    const state = newState(DROWNED_BELL, seats);
    const a = resolveTurn({ module: DROWNED_BELL, state, seats, votes: [{ seatId: "u:phil", choiceId: "ask" }], seed: "x" });
    const b = resolveTurn({ module: DROWNED_BELL, state, seats, votes: [{ seatId: "u:phil", choiceId: "ask" }], seed: "x" });
    expect(a).toEqual(b);
  });

  it("an override wins regardless of votes and can only be used once", () => {
    const state = newState(DROWNED_BELL, seats);
    const r = resolveTurn({ module: DROWNED_BELL, state, seats, votes: [{ seatId: "u:phil", choiceId: "haggle", override: true }], seed: "s" });
    expect(r.log.choiceId).toBe("haggle");
    expect(r.log.decidedBy).toBe("override");
    expect(r.state.overridesUsed).toEqual(["u:phil"]);
    const r2 = resolveTurn({ module: DROWNED_BELL, state: r.state, seats, votes: [{ seatId: "u:phil", choiceId: "lights", override: true }], seed: "t" });
    expect(r2.log.decidedBy).not.toBe("override");
  });

  it("companions vote by personality", () => {
    const state = newState(DROWNED_BELL, seats);
    const r = resolveTurn({ module: DROWNED_BELL, state, seats, votes: [], seed: "p" });
    const gorrim = r.log.votes.find((v) => v.seatId === "c:gorrim")!; // bold
    expect(gorrim.auto).toBe(true);
    expect(getScene(DROWNED_BELL, "tavern").choices.find((c) => c.id === gorrim.choiceId)!.tags).toContain("bold");
  });

  it("ignores a vote for a choice the player can't see", () => {
    const state = newState(DROWNED_BELL, seats);
    const r = resolveTurn({ module: DROWNED_BELL, state, seats, votes: [{ seatId: "c:sefa", choiceId: "pocket" }], seed: "q" });
    expect(r.log.votes.find((v) => v.seatId === "c:sefa")!.auto).toBe(true);
  });

  it("always finishes within the turn limit, never below 0 HP", () => {
    for (let game = 0; game < 300; game++) {
      let state = newState(DROWNED_BELL, seats);
      let turns = 0;
      while (!state.finished) {
        const scene = getScene(DROWNED_BELL, state.sceneId);
        const options = optionsFor(scene, state, seats[0]);
        const pick = options[(game + turns) % options.length];
        state = resolveTurn({ module: DROWNED_BELL, state, seats, votes: [{ seatId: "u:phil", choiceId: pick.id }], seed: `g${game}t${turns}` }).state;
        turns++;
        for (const s of seats) expect(state.hp[s.id]).toBeGreaterThanOrEqual(0);
        expect(turns).toBeLessThanOrEqual(DROWNED_BELL.maxTurns);
      }
      expect(state.ending).toBeDefined();
    }
  });
});
