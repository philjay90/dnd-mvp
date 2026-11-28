import { describe, expect, it } from "vitest";
import { buildCharacter, PREMADES } from "../src/engine/character";
import { COMPANIONS } from "../src/engine/companions";
import { choicesFor, deadEnds, getScene, newState, resolveTurn, validateModule, type AdventureModule, type Seat } from "../src/engine/adventure";
import { ACTIONS_PER_SCENE, ActionError, actionsLeft, probesFor, resolveAction } from "../src/engine/explore";
import { DEAD_SIGNAL } from "../src/engine/modules/dead-signal";
import { TUTORIAL } from "../src/engine/modules/tutorial";

const seats: Seat[] = [
  { id: "u:a", sheet: buildCharacter(PREMADES[1]) },
  { id: "u:b", sheet: buildCharacter(PREMADES[2]) },
  ...COMPANIONS.slice(0, 2).map((c) => ({ id: `c:${c.id}`, sheet: buildCharacter(c.choices), personality: c.personality })),
];

/** Find a seed whose d20 roll makes the action succeed (or fail). */
function act(m: AdventureModule, state: ReturnType<typeof newState>, seatId: string, kind: "look" | "talk" | "use", id: string, want?: boolean) {
  for (let i = 0; i < 500; i++) {
    const r = resolveAction({ module: m, state, seats, seatId, kind, id, seed: `s${i}` });
    if (want === undefined || r.log.success === want) return r;
  }
  throw new Error("no seed found");
}

describe("look and talk content", () => {
  it("built-in adventures are valid and every clue pays off", () => {
    expect(validateModule(DEAD_SIGNAL)).toEqual([]);
    expect(validateModule(TUTORIAL, 1)).toEqual([]);
    expect(deadEnds(DEAD_SIGNAL)).toEqual([]);
    expect(deadEnds(TUTORIAL)).toEqual([]);
  });

  it("the validator catches broken look/talk data", () => {
    const bad: AdventureModule = structuredClone(DEAD_SIGNAL);
    const tavern = bad.scenes[0];
    delete tavern.talk!.topics[1].failure;
    tavern.look![0].success.item = "nothing";
    tavern.look![0].failure!.damage = "1d4";
    const errs = validateModule(bad);
    expect(errs.some((e) => e.includes("no failure"))).toBe(true);
    expect(errs.some((e) => e.includes("unknown item"))).toBe(true);
    expect(errs.some((e) => e.includes("isn't marked risky"))).toBe(true);
  });

  it("flags a clue that leads nowhere", () => {
    const bad: AdventureModule = structuredClone(DEAD_SIGNAL);
    bad.scenes[0].look![0].success.setFlag = "unused_flag";
    expect(deadEnds(bad).some((e) => e.includes("unused_flag"))).toBe(true);
  });
});

describe("personal actions", () => {
  it("are deterministic for the same seed", () => {
    const state = newState(DEAD_SIGNAL, seats);
    const a = resolveAction({ module: DEAD_SIGNAL, state, seats, seatId: "u:a", kind: "look", id: "radio", seed: "x" });
    const b = resolveAction({ module: DEAD_SIGNAL, state, seats, seatId: "u:a", kind: "look", id: "radio", seed: "x" });
    expect(a).toEqual(b);
  });

  it("a success goes in the shared journal, unlocks a vote choice, and is done for everyone", () => {
    const state = newState(DEAD_SIGNAL, seats);
    const { state: s2, log } = act(DEAD_SIGNAL, state, "u:a", "look", "radio", true);
    expect(log.check?.success).toBe(true);
    expect(s2.journal?.[0]).toMatchObject({ kind: "clue", by: seats[0].sheet.name });
    expect(s2.flags).toContain("code");
    const b = probesFor(getScene(DEAD_SIGNAL, "tavern"), s2, seats, seats[1]).find((p) => p.probe.id === "radio")!;
    expect(b.status).toBe("done");
    // Later at the pump station, the code opens a new route in the vote.
    const mill = getScene(DEAD_SIGNAL, "mill");
    expect(choicesFor(mill, s2, seats[1]).map((c) => c.id)).toContain("code");
    expect(choicesFor(mill, state, seats[1]).map((c) => c.id)).not.toContain("code");
  });

  it("a failure stays open to friends, who then roll with advantage", () => {
    const state = newState(DEAD_SIGNAL, seats);
    const { state: s2 } = act(DEAD_SIGNAL, state, "u:a", "look", "radio", false);
    const scene = getScene(DEAD_SIGNAL, "tavern");
    expect(probesFor(scene, s2, seats, seats[0]).find((p) => p.probe.id === "radio")!.status).toBe("tried");
    const forB = probesFor(scene, s2, seats, seats[1]).find((p) => p.probe.id === "radio")!;
    expect(forB.status).toBe("open");
    expect(forB.help).toBe(true);
    expect(() => resolveAction({ module: DEAD_SIGNAL, state: s2, seats, seatId: "u:a", kind: "look", id: "radio", seed: "y" })).toThrow(ActionError);
    const r = resolveAction({ module: DEAD_SIGNAL, state: s2, seats, seatId: "u:b", kind: "look", id: "radio", seed: "y" });
    expect(r.log.check?.advantage).toBe(true);
  });

  it(`each player gets ${ACTIONS_PER_SCENE} per scene, back when the scene changes`, () => {
    let state = newState(DEAD_SIGNAL, seats);
    state = act(DEAD_SIGNAL, state, "u:a", "talk", "what").state;
    state = act(DEAD_SIGNAL, state, "u:a", "talk", "base").state;
    expect(actionsLeft(state, "u:a")).toBe(0);
    expect(actionsLeft(state, "u:b")).toBe(ACTIONS_PER_SCENE);
    expect(() => resolveAction({ module: DEAD_SIGNAL, state, seats, seatId: "u:a", kind: "look", id: "radio", seed: "z" })).toThrow(/used your actions/);
    state = resolveTurn({ module: DEAD_SIGNAL, state, seats, votes: [{ seatId: "u:a", choiceId: "go" }, { seatId: "u:b", choiceId: "go" }], seed: "t" }).state;
    expect(actionsLeft(state, "u:a")).toBe(ACTIONS_PER_SCENE);
  });

  it("hidden spots appear only for a sharp-eyed party", () => {
    const scene = getScene(DEAD_SIGNAL, "tunnel");
    const state = { ...newState(DEAD_SIGNAL, seats), sceneId: "tunnel" };
    const best = Math.max(...seats.map((s) => s.sheet.passivePerception));
    const shown = probesFor(scene, state, seats, seats[0]).some((p) => p.probe.id === "locker");
    expect(shown).toBe(best >= 14);
    const blind = seats.map((s) => ({ ...s, sheet: { ...s.sheet, passivePerception: 10 } }));
    expect(probesFor(scene, state, blind, blind[0]).some((p) => p.probe.id === "locker")).toBe(false);
  });

  it("an edge gives advantage on the party's next roll of that kind, once", () => {
    let state = { ...newState(DEAD_SIGNAL, seats), sceneId: "road" };
    state = act(DEAD_SIGNAL, state, "u:a", "look", "drums", true).state;
    expect(state.edges).toContain("save:con");
    const r = resolveTurn({ module: DEAD_SIGNAL, state, seats, votes: [{ seatId: "u:a", choiceId: "bog" }, { seatId: "u:b", choiceId: "bog" }], seed: "q" });
    expect(r.log.check?.advantage).toBe(true);
    expect(r.state.edges ?? []).not.toContain("save:con");
  });

  it("items go in the kit and heal the most hurt friend when used", () => {
    let state = { ...newState(TUTORIAL, seats), sceneId: "workshop" };
    state = act(TUTORIAL, state, "u:a", "look", "suit", true).state;
    expect(state.kit).toEqual(["stim"]);
    expect(state.journal?.some((j) => j.kind === "item")).toBe(true);
    state.hp["u:b"] = 1;
    const used = resolveAction({ module: TUTORIAL, state, seats, seatId: "u:a", kind: "use", id: "stim", seed: "u" });
    expect(used.state.kit).toEqual([]);
    expect(used.state.hp["u:b"]).toBe(Math.min(seats[1].sheet.maxHp, 11));
    expect(() => resolveAction({ module: TUTORIAL, state: used.state, seats, seatId: "u:a", kind: "use", id: "stim", seed: "v" })).toThrow(ActionError);
  });

  it("a risky failure can hurt, and an offended NPC clams up for everyone", () => {
    let state = { ...newState(DEAD_SIGNAL, seats), sceneId: "belfry" };
    const r = act(DEAD_SIGNAL, state, "u:a", "talk", "orders", false);
    expect(r.log.hpChanges[0].delta).toBeLessThan(0);
    state = r.state;
    expect(probesFor(getScene(DEAD_SIGNAL, "belfry"), state, seats, seats[1]).find((p) => p.probe.id === "orders")!.status).toBe("done");
  });

  it("no look or talk in fights", () => {
    const state = { ...newState(DEAD_SIGNAL, seats), sceneId: "boss" };
    expect(probesFor(getScene(DEAD_SIGNAL, "boss"), state, seats, seats[0])).toEqual([]);
  });
});
