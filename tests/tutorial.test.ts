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
        // Half the games play as if the player had asked Rafa what the skiff needs (the longer path, via the bar).
        if (g % 2) state.flags.push("needs_cell");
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

  it("only shows each class its own private choice (at the bar, hunting for a power cell)", () => {
    const deck = getScene(TUTORIAL, "counter");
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

describe("the goal comes out of conversation", async () => {
  const { choicesFor, hasFlag } = await import("../src/engine/adventure");
  const { resolveAction, actionsLeft } = await import("../src/engine/explore");
  const seats: Seat[] = [{ id: "u:me", sheet: buildCharacter(PREMADES[0]) }];
  const talk = (state: ReturnType<typeof newState>, kind: "look" | "talk", id: string) => {
    for (let i = 0; i < 500; i++) {
      const r = resolveAction({ module: TUTORIAL, state, seats, seatId: "u:me", kind, id, seed: `s${i}` });
      if (r.log.success) return r.state;
    }
    throw new Error("never succeeds");
  };

  it("nothing in the opening names the power cell; asking Rafa is what reveals it", () => {
    const deck = getScene(TUTORIAL, "deck");
    expect(deck.text.toLowerCase()).not.toMatch(/battery|power cell/);
    for (const c of deck.choices) expect(c.label.toLowerCase()).not.toMatch(/battery|cell/);
    let state = { ...newState(TUTORIAL, seats), sceneId: "workshop" };
    const before = choicesFor(getScene(TUTORIAL, "workshop"), state, seats[0]).map((c) => c.id);
    expect(before).not.toContain("hunt");
    state = talk(state, "talk", "skiff");
    expect(choicesFor(getScene(TUTORIAL, "workshop"), state, seats[0]).map((c) => c.id)).toContain("hunt");
  });

  it("follow-up questions open up: Bao's answer about the ferry leads to Tam's story, and his hand leads to his cell", () => {
    let state = newState(TUTORIAL, seats);
    expect(actionsLeft(state, "u:me", TUTORIAL)).toBe(4);
    state = talk(state, "talk", "shore");
    state = talk(state, "talk", "tam");
    expect(state.edges).toContain("animal_handling");
    state = talk(state, "look", "hand");
    state = { ...state, sceneId: "counter", spent: {} };
    state = talk(state, "talk", "fix");
    expect(hasFlag(state, "tam_cell")).toBe(true);
    expect(choicesFor(getScene(TUTORIAL, "counter"), state, seats[0]).map((c) => c.id)).toContain("tam");
  });
});
