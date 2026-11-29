/**
 * Look, Talk and Kit: personal actions beside the party vote.
 *
 * Each player gets ACTIONS_PER_SCENE actions per scene. They resolve at once,
 * use no party turn and need no vote. Whoever acts rolls with their own skill.
 * What they find goes into the party's shared Journal. A spot or topic one
 * player fails stays open to the others, who then roll with advantage (help).
 *
 * Like resolveTurn, this is a pure function of its inputs and a seed, so a
 * reload can never re-roll a failure.
 */
import { makeRng, roll, rollD20, seedFrom } from "./dice";
import {
  checkName,
  getScene,
  hasFlag,
  type AdventureModule,
  type AdventureState,
  type Find,
  type Item,
  type JournalEntry,
  type Probe,
  type Scene,
  type Seat,
} from "./adventure";
import type { Ability, SkillId } from "./srd/core";

export const ACTIONS_PER_SCENE = 2;

export type ActionKind = "look" | "talk" | "use";

export class ActionError extends Error {}

export interface ProbeView {
  kind: "look" | "talk";
  key: string;
  probe: Probe;
  /** open: you can try it. tried: you failed it (others still can). done: finished for everyone. */
  status: "open" | "tried" | "done";
  /** Names of those who tried and failed it so far. */
  failedBy: string[];
  /** For hidden spots: who in the party noticed it. */
  noticedBy?: string;
  /** You'd roll with advantage (someone else tried first). */
  help: boolean;
}

export interface ActionLog {
  turn: number;
  sceneId: string;
  seatId: string;
  name: string;
  kind: ActionKind;
  id: string;
  label: string;
  check?: { kind: string; dc: number; roll: number; bonus: number; total: number; success: boolean; advantage: boolean };
  success: boolean;
  text: string;
  journal?: JournalEntry;
  hpChanges: { name: string; delta: number; knockedOut: boolean }[];
}

export function probeKey(sceneId: string, kind: "look" | "talk", id: string): string {
  return `${sceneId}/${kind}:${id}`;
}

export function actionsLeft(state: AdventureState, seatId: string, m?: Pick<AdventureModule, "actionsPerScene">): number {
  return Math.max(0, (m?.actionsPerScene ?? ACTIONS_PER_SCENE) - (state.spent?.[seatId] ?? 0));
}

function bonusFor(seat: Seat, kind: string): number {
  if (kind.startsWith("save:")) return seat.sheet.saves[kind.slice(5) as Ability].bonus;
  return seat.sheet.skills.find((s) => s.id === (kind as SkillId))?.bonus ?? 0;
}

/** The Look spots and Talk topics this seat can see in a scene. */
export function probesFor(scene: Scene, state: AdventureState, seats: Seat[], seat: Seat): ProbeView[] {
  if (scene.fight || scene.ending) return [];
  const awake = seats.filter((s) => (state.hp[s.id] ?? 0) > 0);
  const sharpest = awake.reduce<Seat | undefined>((a, b) => (!a || b.sheet.passivePerception > a.sheet.passivePerception ? b : a), undefined);
  const names = new Map(seats.map((s) => [s.id, s.sheet.name]));
  const out: ProbeView[] = [];
  const add = (kind: "look" | "talk", p: Probe) => {
    if (p.requiresFlag && !hasFlag(state, p.requiresFlag)) return;
    if (p.hidden !== undefined && (!sharpest || sharpest.sheet.passivePerception < p.hidden)) return;
    const key = probeKey(scene.id, kind, p.id);
    const tried = state.tried?.[key] ?? [];
    const status = state.solved?.includes(key) ? "done" : tried.includes(seat.id) ? "tried" : "open";
    out.push({
      kind,
      key,
      probe: p,
      status,
      failedBy: tried.map((id) => names.get(id) ?? "?"),
      noticedBy: p.hidden !== undefined ? sharpest?.sheet.name : undefined,
      help: !!p.check && tried.some((id) => id !== seat.id),
    });
  };
  for (const p of scene.look ?? []) add("look", p);
  for (const p of scene.talk?.topics ?? []) add("talk", p);
  return out;
}

/** The items the party carries, with their details. */
export function kitItems(module: AdventureModule, state: AdventureState): Item[] {
  return (state.kit ?? []).flatMap((id) => module.items?.find((i) => i.id === id) ?? []);
}

/**
 * Take one personal action. Throws ActionError (with a message fit to show
 * the player) when it isn't allowed.
 */
export function resolveAction(args: {
  module: AdventureModule;
  state: AdventureState;
  seats: Seat[];
  seatId: string;
  kind: ActionKind;
  id: string;
  seed: string;
}): { state: AdventureState; log: ActionLog } {
  const { module: m, seats, kind, id } = args;
  const state: AdventureState = structuredClone(args.state);
  if (state.finished) throw new ActionError("This adventure is over.");
  const seat = seats.find((s) => s.id === args.seatId);
  if (!seat) throw new ActionError("You're not playing in this adventure.");
  if ((state.hp[seat.id] ?? 0) <= 0) throw new ActionError("You're knocked out.");
  if (actionsLeft(state, seat.id, m) <= 0) throw new ActionError("You've used your actions for this scene.");
  const scene = getScene(m, state.sceneId);
  const rng = makeRng(seedFrom(args.seed));
  const base = { turn: state.turn, sceneId: scene.id, seatId: seat.id, name: seat.sheet.name, kind, id };
  const spend = () => {
    state.spent = { ...(state.spent ?? {}), [seat.id]: (state.spent?.[seat.id] ?? 0) + 1 };
  };

  if (kind === "use") {
    const item = kitItems(m, state).find((i) => i.id === id);
    if (!item) throw new ActionError("The party doesn't have that.");
    if (!item.use) throw new ActionError(`The ${item.name} isn't something you use on its own.`);
    spend();
    // Use your own copy if you carry one, else the first.
    const kit = state.kit!;
    const owners = state.kitOwners ?? kit.map(() => "");
    let at = kit.findIndex((k, n) => k === id && owners[n] === seat.id);
    if (at < 0) at = kit.indexOf(id);
    state.kit = kit.filter((_, n) => n !== at);
    state.kitOwners = owners.filter((_, n) => n !== at);
    const hpChanges: ActionLog["hpChanges"] = [];
    let text = `${seat.sheet.name} uses the ${item.name}.`;
    if (item.use.heal) {
      // The most hurt member of the party gets it (knocked-out friends first).
      const target = seats.reduce((a, b) => (b.sheet.maxHp - (state.hp[b.id] ?? 0) > a.sheet.maxHp - (state.hp[a.id] ?? 0) ? b : a));
      const before = state.hp[target.id] ?? 0;
      state.hp[target.id] = Math.min(target.sheet.maxHp, before + item.use.heal);
      if (state.hp[target.id] !== before) hpChanges.push({ name: target.sheet.name, delta: state.hp[target.id] - before, knockedOut: false });
      text += target.id === seat.id ? " It patches you up." : ` It patches up ${target.sheet.name}.`;
    }
    if (item.use.edge) {
      state.edges = [...new Set([...(state.edges ?? []), item.use.edge])];
      text += ` The party's next ${checkName(item.use.edge)} roll has advantage.`;
    }
    return { state, log: { ...base, label: `Use the ${item.name}`, success: true, text, hpChanges } };
  }

  const view = probesFor(scene, state, seats, seat).find((v) => v.kind === kind && v.probe.id === id);
  if (!view) throw new ActionError("That isn't there to try.");
  if (view.status === "done") throw new ActionError("That's already been done.");
  if (view.status === "tried") throw new ActionError("You've tried that. Someone else could have a go.");
  const p = view.probe;
  spend();

  let success = true;
  let check: ActionLog["check"];
  if (p.check) {
    const advantage = view.help || !!state.edges?.includes(p.check.kind);
    if (!view.help && advantage) state.edges = state.edges!.filter((e) => e !== p.check!.kind);
    const r = rollD20(rng, advantage ? "advantage" : "normal").kept;
    const bonus = bonusFor(seat, p.check.kind);
    success = r + bonus >= p.check.dc;
    check = { kind: p.check.kind, dc: p.check.dc, roll: r, bonus, total: r + bonus, success, advantage };
  }
  const find: Find = success ? p.success : p.failure!;
  if (success || find.closeTopic) {
    state.solved = [...(state.solved ?? []), view.key];
  } else {
    state.tried = { ...(state.tried ?? {}), [view.key]: [...(state.tried?.[view.key] ?? []), seat.id] };
  }

  const hpChanges: ActionLog["hpChanges"] = [];
  if (find.damage) {
    const dmg = Math.max(0, roll(rng, find.damage).total);
    state.hp[seat.id] = Math.max(0, (state.hp[seat.id] ?? 0) - dmg);
    const down = state.hp[seat.id] === 0;
    hpChanges.push({ name: seat.sheet.name, delta: -dmg, knockedOut: down });
    if (down && !(state.knockouts ??= []).includes(seat.id)) state.knockouts.push(seat.id);
  }
  if (find.setFlag && !state.flags.includes(find.setFlag)) state.flags.push(find.setFlag);
  if (find.gold) state.gold = Math.max(0, state.gold + find.gold);
  if (find.edge) state.edges = [...new Set([...(state.edges ?? []), find.edge])];

  let journal: JournalEntry | undefined;
  const add = (e: Omit<JournalEntry, "turn" | "by">) => {
    const entry = { ...e, turn: state.turn, by: seat.sheet.name };
    state.journal = [...(state.journal ?? []), entry];
    journal ??= entry;
  };
  if (find.journal) add(find.journal);
  if (find.item) {
    const item = m.items?.find((i) => i.id === find.item);
    if (item) {
      state.kitOwners = [...(state.kitOwners ?? (state.kit ?? []).map(() => "")), seat.id];
      state.kit = [...(state.kit ?? []), item.id];
      add({ kind: "item", text: `${item.name}: ${item.text}` });
    }
  }
  return { state, log: { ...base, label: p.label, check, success, text: find.text, journal, hpChanges } };
}

/** "Perception, Tricky" style difficulty word for a DC, so the list doesn't read like a spreadsheet. */
export function difficulty(dc: number): string {
  if (dc <= 9) return "Easy";
  if (dc <= 12) return "Tricky";
  if (dc <= 15) return "Hard";
  return "Very hard";
}
