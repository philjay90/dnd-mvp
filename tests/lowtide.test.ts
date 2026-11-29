import { describe, expect, it } from "vitest";
import { buildCharacter, PREMADES } from "../src/engine/character";
import { newState, type Item, type Seat } from "../src/engine/adventure";
import { resolveAction } from "../src/engine/explore";
import { TUTORIAL } from "../src/engine/modules/tutorial";
import {
  arrive,
  BEACON,
  cleanLowTide,
  fillPack,
  kitToPacks,
  lowTideAction,
  lowTideSeat,
  moveItems,
  PACK_SIZE,
  packIntoAdventure,
  whereIs,
  type LowTideState,
  type Room,
} from "../src/engine/lowtide";

const stim: Item = { id: "stim", name: "Stim pen", text: "Heals 10 HP.", use: { heal: 10 } };
const keycard: Item = { id: "card", name: "Keycard", text: "Opens the vault." };

describe("where a character is", () => {
  const now = Date.parse("2026-11-29T12:00:00Z");
  it("tells tutorial, aboard, on the boats and ashore apart", () => {
    expect(whereIs({ ashore: false, at_low_tide: false, boat_eta: null }, now)).toBe("tutorial");
    expect(whereIs({ ashore: true, at_low_tide: true, boat_eta: null }, now)).toBe("low_tide");
    expect(whereIs({ ashore: true, at_low_tide: false, boat_eta: "2026-11-29T20:00:00Z" }, now)).toBe("boat");
    expect(whereIs({ ashore: true, at_low_tide: false, boat_eta: "2026-11-29T11:00:00Z" }, now)).toBe("low_tide");
    expect(whereIs({ ashore: true, at_low_tide: false, boat_eta: null }, now)).toBe("ashore");
  });
});

describe("pack and stash", () => {
  it("pack items join the Kit under fresh ids, marked with their owner, and go home with them", () => {
    const seats: Seat[] = [
      { id: "u:a", sheet: buildCharacter(PREMADES[0]) },
      { id: "u:b", sheet: buildCharacter(PREMADES[1]) },
    ];
    const start = packIntoAdventure(TUTORIAL, newState(TUTORIAL, seats), [
      { seatId: "u:a", items: [stim, keycard] },
      { seatId: "u:b", items: [stim] },
    ]);
    expect(start.state.kit).toEqual(["pk0_stim", "pk1_card", "pk2_stim"]);
    expect(start.state.kitOwners).toEqual(["u:a", "u:a", "u:b"]);
    // b uses a stim: b's own copy goes.
    const used = resolveAction({ module: start.module, state: start.state, seats, seatId: "u:b", kind: "use", id: "pk2_stim", seed: "x" }).state;
    expect(used.kitOwners).toEqual(["u:a", "u:a"]);
    const home = kitToPacks(start.module, used);
    // Story items (no use) stay with their adventure.
    expect(home["u:a"]).toEqual([stim]);
    expect(home["u:b"]).toBeUndefined();
  });

  it("something found on an adventure belongs to whoever found it", () => {
    const seats: Seat[] = [{ id: "u:me", sheet: buildCharacter(PREMADES[0]) }];
    let state = newState(TUTORIAL, seats);
    state = { ...state, sceneId: "workshop" };
    for (let i = 0; i < 200; i++) {
      const r = resolveAction({ module: TUTORIAL, state, seats, seatId: "u:me", kind: "look", id: "suit", seed: `s${i}` });
      if (r.log.success) {
        state = r.state;
        break;
      }
    }
    expect(state.kit).toEqual(["stim"]);
    expect(kitToPacks(TUTORIAL, state)["u:me"]?.map((i) => i.id)).toEqual(["stim"]);
  });

  it("a full pack loses what doesn't fit", () => {
    const full = Array.from({ length: PACK_SIZE - 1 }, () => stim);
    const r = fillPack(full, [stim, { ...stim, name: "Second" }]);
    expect(r.pack).toHaveLength(PACK_SIZE);
    expect(r.lost.map((i) => i.name)).toEqual(["Second"]);
  });

  it("moves ticked items across, up to the room there is", () => {
    const r = moveItems([stim, keycard, stim], [], [2, 0, 0, 9], 1);
    expect(r.moved).toBe(1);
    expect(r.full).toBe(true);
    expect(r.to).toEqual([stim]);
    expect(r.from).toEqual([keycard, stim]);
  });
});

describe("the gulls (hidden quest)", () => {
  const seat = lowTideSeat(PREMADES[0]);

  /** Try an action, re-visiting (fresh dice) until it works. */
  function doIt(lt: LowTideState, room: Room, kind: "look" | "talk", id: string): LowTideState {
    for (let i = 0; i < 50; i++) {
      const r = lowTideAction({ lt, room, seat, kind, id, seed: `t${lt.visit}:${id}` });
      if (r.log.success) return r.lt;
      lt = arrive(r.lt);
    }
    throw new Error(`never managed ${id}`);
  }

  it("only appears for players who keep asking, and ends with the beacon", () => {
    let lt = arrive(cleanLowTide({}));
    expect(() => lowTideAction({ lt, room: "bar", seat, kind: "talk", id: "gulls", seed: "a" })).toThrow();
    expect(() => lowTideAction({ lt, room: "bar", seat, kind: "look", id: "stern", seed: "a" })).toThrow();
    lt = doIt(lt, "bar", "talk", "how");
    lt = doIt(lt, "bar", "talk", "gulls");
    expect(() => lowTideAction({ lt, room: "bar", seat, kind: "talk", id: "drone", seed: "a" })).toThrow();
    lt = doIt(lt, "bar", "look", "stern");
    lt = doIt(lt, "workshop", "talk", "bird");
    lt = doIt(lt, "bar", "talk", "drone");
    expect(lt.flags).not.toContain(BEACON);
    lt = doIt(lt, "bar", "talk", "tag");
    expect(lt.flags).toContain(BEACON);
    expect(lt.journal.some((j) => j.text.startsWith("Beacon tag"))).toBe(true);
  });

  it("a failed roll can't be retried until the next visit", () => {
    let lt = arrive(cleanLowTide({ flags: ["drone_known"] }));
    let failed: LowTideState | undefined;
    for (let i = 0; i < 100 && !failed; i++) {
      const r = lowTideAction({ lt, room: "bar", seat, kind: "talk", id: "drone", seed: `f${i}` });
      if (!r.log.success) failed = r.lt;
    }
    expect(failed).toBeDefined();
    expect(() => lowTideAction({ lt: failed!, room: "bar", seat, kind: "talk", id: "drone", seed: "again" })).toThrow();
    lt = arrive(failed!);
    expect(lt.tried).toEqual({});
  });
});
