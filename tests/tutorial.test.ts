import { describe, expect, it } from "vitest";
import { buildCharacter, PREMADES } from "../src/engine/character";
import { getScene, newState, optionsFor, resolveTurn, validateModule, type Seat } from "../src/engine/adventure";
import { TUTORIAL } from "../src/engine/modules/tutorial";

describe("get-to-shore tutorial", () => {
  it("is a valid module for one player", () => {
    expect(validateModule(TUTORIAL, 1)).toEqual([]);
  });

  it("every class reaches an ending in time, and the crab fight is usually won (losing is harmless here)", () => {
    for (const p of PREMADES) {
      const seats: Seat[] = [{ id: "u:me", sheet: buildCharacter(p) }];
      let wins = 0;
      const games = 200;
      for (let g = 0; g < games; g++) {
        let state = newState(TUTORIAL, seats);
        let turns = 0;
        const seen = new Set<string>();
        while (!state.finished) {
          const scene = getScene(TUTORIAL, state.sceneId);
          seen.add(scene.id);
          const options = optionsFor(scene, state, seats[0]);
          // In the fight, play like a real player (attack rather than only defend).
          const pick = scene.fight ? (options.find((o) => o.id !== "defend") ?? options[0]) : options[(g + turns) % options.length];
          state = resolveTurn({ module: TUTORIAL, state, seats, votes: [{ seatId: "u:me", choiceId: pick.id }], seed: `${p.name}${g}t${turns}` }).state;
          turns++;
          expect(turns).toBeLessThanOrEqual(TUTORIAL.maxTurns);
        }
        expect(seen.has("fight")).toBe(true); // everyone practises combat
        if (state.ending === "victory") wins++;
      }
      expect(wins / games, `${p.name} win rate`).toBeGreaterThan(0.75);
    }
  });

  it("only shows each class its own private choice", () => {
    const deck = getScene(TUTORIAL, "deck");
    for (const p of PREMADES) {
      const seat = { id: "u:me", sheet: buildCharacter(p) };
      const ids = optionsFor(deck, newState(TUTORIAL, [seat]), seat).map((o) => o.id);
      expect(ids).toContain(p.classId);
      expect(ids.filter((i) => ["fighter", "rogue", "cleric", "wizard"].includes(i))).toHaveLength(1);
    }
  });
});

describe("fight target", () => {
  it("points at a live, hurt enemy (or nothing) after each fight turn", () => {
    const seats: Seat[] = [{ id: "u:me", sheet: buildCharacter(PREMADES[0]) }];
    for (let g = 0; g < 50; g++) {
      let state = newState(TUTORIAL, seats);
      state = { ...state, sceneId: "fight" };
      while (!state.finished && state.sceneId === "fight") {
        state = resolveTurn({ module: TUTORIAL, state, seats, votes: [{ seatId: "u:me", choiceId: "attack" }], seed: `t${g}${state.turn}` }).state;
        const f = state.fight;
        if (f?.target) {
          const t = f.enemies.find((e) => e.key === f.target)!;
          expect(t.hp).toBeGreaterThan(0);
          expect(t.hp).toBeLessThan(t.maxHp);
        }
      }
    }
  });
});

describe("boat art", () => {
  it("shows the skiff once the party has one, otherwise the raft", async () => {
    const { sceneArt, getScene } = await import("../src/engine/adventure");
    const { TUTORIAL } = await import("../src/engine/modules/tutorial");
    for (const id of ["launch", "fight"]) {
      const s = getScene(TUTORIAL, id);
      expect(sceneArt(s, { flags: [] })).toBe("/art/raft.png");
      expect(sceneArt(s, { flags: ["skiff"] })).toBe("/art/skiff.png");
    }
  });
});
