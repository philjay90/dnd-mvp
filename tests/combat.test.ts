import { describe, expect, it } from "vitest";
import { buildCharacter } from "../src/engine/character";
import { COMPANIONS } from "../src/engine/companions";
import { getScene, newState, optionsFor, resolveTurn, validateModule, type Seat, type AdventureModule } from "../src/engine/adventure";
import { DEAD_SIGNAL } from "../src/engine/modules/dead-signal";
import { initFight, PLANS } from "../src/engine/combat";
import { MONSTERS } from "../src/engine/srd/monsters";

const four: Seat[] = COMPANIONS.slice(0, 4).map((c) => ({ id: `c:${c.id}`, sheet: buildCharacter(c.choices), personality: c.personality }));

/** Play one fight many times with AI companions; report averages. */
function sim(fightId: string, seats: Seat[], n = 300) {
  const m: AdventureModule = { ...DEAD_SIGNAL, start: fightId, maxTurns: 50 };
  let turns = 0;
  let wins = 0;
  let maxTurns = 0;
  for (let g = 0; g < n; g++) {
    let st = newState(m, seats);
    let t = 0;
    while (st.sceneId === fightId && !st.finished) {
      st = resolveTurn({ module: m, state: st, seats, votes: [], seed: `${fightId}${g}-${t}` }).state;
      t++;
      for (const s of seats) expect(st.hp[s.id]).toBeGreaterThanOrEqual(0);
    }
    turns += t;
    maxTurns = Math.max(maxTurns, t);
    if (getScene(m, st.sceneId).id === getScene(m, fightId).fight!.win.goto) wins++;
  }
  return { avgTurns: turns / n, winRate: wins / n, maxTurns };
}

describe("fights", () => {
  it("every monster has sane numbers", () => {
    for (const m of MONSTERS) {
      expect(m.hp).toBeGreaterThan(0);
      expect(m.ac).toBeGreaterThanOrEqual(8);
      expect(m.damage).toMatch(/^\d+d\d+([+-]\d+)?$/);
    }
  });

  it("fight scenes are validated", () => {
    const bad: AdventureModule = structuredClone(DEAD_SIGNAL);
    const boss = bad.scenes.find((s) => s.id === "boss")!;
    boss.fight!.enemies.push({ monster: "dragon", count: 1 });
    boss.fight!.win.goto = "nowhere";
    const errs = validateModule(bad);
    expect(errs.some((e) => e.includes("Unknown monster dragon"))).toBe(true);
    expect(errs.some((e) => e.includes("missing scene nowhere"))).toBe(true);
    // Too much XP for a party of 1.
    expect(validateModule(DEAD_SIGNAL, 1).some((e) => e.includes("too hard"))).toBe(true);
    expect(validateModule(DEAD_SIGNAL, 4)).toEqual([]);
  });

  it("players see their class plans in a fight, and retreat only when allowed", () => {
    const m: AdventureModule = { ...DEAD_SIGNAL, start: "boss" };
    const st = newState(m, four);
    const scene = getScene(m, "boss");
    const fighterPlans = optionsFor(scene, st, four[0]).map((p) => p.id);
    expect(fighterPlans).toContain("surge");
    expect(fighterPlans).not.toContain("heal");
    expect(fighterPlans).toContain("retreat");
    expect(PLANS.length).toBeGreaterThan(8);
  });

  it("smaller parties face smaller fights", () => {
    const spec = getScene(DEAD_SIGNAL, "boss").fight!;
    expect(initFight("boss", spec, 2).enemies.length).toBeLessThan(initFight("boss", spec, 4).enemies.length);
  });

  it("a party of 4 wins its fights in a few turns (balance guard)", () => {
    for (const f of ["yard_fight", "tunnel_fight", "boss"]) {
      const r = sim(f, four);
      expect(r.winRate).toBeGreaterThan(0.9);
      expect(r.avgTurns).toBeGreaterThanOrEqual(1);
      expect(r.avgTurns).toBeLessThanOrEqual(4);
    }
  });

  it("retreating flees the fight when most of the party chooses it", () => {
    const m: AdventureModule = { ...DEAD_SIGNAL, start: "boss" };
    const st = newState(m, four);
    const r = resolveTurn({ module: m, state: st, seats: four, votes: four.map((s) => ({ seatId: s.id, choiceId: "retreat" })), seed: "run" });
    expect(r.log.fight?.result).toBe("fled");
    expect(r.state.sceneId).toBe("retreat");
  });

  it("knocked-out characters get up after the fight and are recorded for scars", () => {
    const m: AdventureModule = { ...DEAD_SIGNAL, start: "boss" };
    let seen = false;
    for (let g = 0; g < 200 && !seen; g++) {
      let st = newState(m, four);
      let t = 0;
      while (st.sceneId === "boss" && !st.finished) {
        st = resolveTurn({ module: m, state: st, seats: four, votes: [], seed: `ko${g}-${t++}` }).state;
      }
      if (st.ending === "victory" && st.knockouts!.length) {
        seen = true;
        for (const s of four) expect(st.hp[s.id]).toBeGreaterThan(0);
      }
    }
    expect(seen).toBe(true);
  });
});

describe("fight rolls for the playback", () => {
  it("every recorded roll points at a line and adds up", async () => {
    const { TUTORIAL } = await import("../src/engine/modules/tutorial");
    const { newState, resolveTurn } = await import("../src/engine/adventure");
    const { buildCharacter, PREMADES } = await import("../src/engine/character");
    let seen = 0;
    for (const pre of PREMADES) {
      const seats = [{ id: "u:me", sheet: buildCharacter(pre) }];
      for (let g = 0; g < 5; g++) {
        let state = { ...newState(TUTORIAL, seats), sceneId: "fight" };
        while (!state.finished && state.sceneId === "fight") {
          const r = resolveTurn({ module: TUTORIAL, state, seats, votes: [{ seatId: "u:me", choiceId: "attack" }], seed: `r${pre.name}${g}${state.turn}` });
          state = r.state;
          const f = r.log.fight;
          if (!f) break;
          for (const [k, roll] of Object.entries(f.rolls ?? {})) {
            expect(Number(k)).toBeLessThan(f.lines.length);
            expect(roll.total).toBe(roll.roll + roll.bonus);
            expect(f.lines[Number(k)]).toMatch(roll.who.split(" ")[0]);
            seen++;
          }
        }
      }
    }
    expect(seen).toBeGreaterThan(20);
  });
});
