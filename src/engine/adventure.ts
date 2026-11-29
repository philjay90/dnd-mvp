/**
 * Adventures as data, and the turn engine that plays them.
 *
 * An adventure "module" is a small graph of scenes. Each scene offers numbered
 * choices; a choice may call for a dice check and has a success and failure
 * outcome. Hand-written modules and (later) AI-generated ones use this same
 * format and pass through the same validator, so the AI can never invent rules,
 * and it never rolls dice: resolveTurn does.
 */
import { makeRng, rollD20, roll, seedFrom, type Rng } from "./dice";
import type { CharacterSheet } from "./character";
import { SKILLS, type Ability, type SkillId } from "./srd/core";
import type { Personality } from "./companions";
import {
  ABSENT_PLAN,
  applyRest,
  companionPlan,
  initFight,
  initResources,
  plansFor,
  runFightTurn,
  type FightSpec,
  type FightState,
  type Resources,
} from "./combat";
import { getMonster, XP_BUDGET_PER_PC } from "./srd/monsters";

export type { FightSpec } from "./combat";

// ---------------------------------------------------------------- format ---

export interface Effects {
  /** Damage dice ("1d6") or flat healing (negative damage not allowed; use heal). */
  damage?: string;
  /** Who takes the damage: the character who made the check, or everyone. */
  damageTo?: "roller" | "party";
  heal?: number;
  gold?: number;
  setFlag?: string;
  /** A rest: short (some HP and abilities back) or long (everything back). */
  rest?: "short" | "long";
}

export interface Outcome {
  text: string;
  goto: string;
  effects?: Effects;
}

export interface Check {
  /** A skill id (e.g. "stealth") or a saving throw ("save:dex"). */
  kind: string;
  dc: number;
  /** "best": the party's best at it rolls. "all": everyone rolls, majority must pass. */
  who: "best" | "all";
}

export interface Choice {
  id: string;
  label: string;
  /** Personality tags so AI companions can pick choices that suit them. */
  tags?: Personality[];
  /** Only characters of this class see (and can vote for) the choice. */
  classOnly?: string;
  requiresFlag?: string;
  check?: Check;
  success: Outcome;
  /** Required when there is a check. */
  failure?: Outcome;
}

export interface Scene {
  id: string;
  title: string;
  art: string;
  /** Show this picture instead of `art` once the party has a story flag (e.g. a skiff instead of a raft). */
  flagArt?: { flag: string; art: string };
  /** What the image generator should draw (AI adventures). */
  imagePrompt?: string;
  /** Lighting note for the image generator (e.g. "torchlit, underground, no sky"). */
  lighting?: string;
  text: string;
  choices: Choice[];
  /** A fight scene has no choices: each player picks a plan instead. */
  fight?: FightSpec;
  /** An ending scene has no choices. */
  ending?: "victory" | "defeat" | "neutral";
  /** Background music; worked out from the scene when left out (see engine/music.ts). */
  music?: "public" | "underground" | "fight";
  /** Spots players can examine on their own, without using a party turn (see engine/explore.ts). */
  look?: Probe[];
  /** Someone players can question on their own, without using a party turn. */
  talk?: { npc: string; topics: Probe[] };
}

// ------------------------------------------------- look, talk and kit ---

/** What a Look or Talk action gives. */
export interface Find {
  text: string;
  /** A Journal entry: a clue for this adventure, or a lore fact about the world. */
  journal?: { kind: "clue" | "lore"; text: string };
  setFlag?: string;
  /** An item id from the module's `items`, added to the party's Kit. */
  item?: string;
  gold?: number;
  /** A check kind (e.g. "stealth"): the party's next roll of it has advantage. */
  edge?: string;
  /** Risky failures only: dice of damage to whoever tried. */
  damage?: string;
  /** The NPC clams up: nobody in the party can ask about this again. */
  closeTopic?: boolean;
}

/** A Look spot or a Talk topic. */
export interface Probe {
  id: string;
  label: string;
  /** Who rolls is whoever takes the action. No check: it just works. */
  check?: { kind: string; dc: number };
  requiresFlag?: string;
  /** Hidden until someone in the party has passive Perception at least this high. */
  hidden?: number;
  /** Shown as Risky: failure can hurt or close doors. */
  risky?: boolean;
  success: Find;
  /** Required when there is a check. */
  failure?: Find;
}

/** Something the party can carry during one adventure. */
export interface Item {
  id: string;
  name: string;
  text: string;
  /** Single use: heal the most hurt party member, or give advantage on the party's next roll of a kind. */
  use?: { heal?: number; edge?: string };
}

export interface AdventureModule {
  id: string;
  title: string;
  blurb: string;
  maxTurns: number;
  /** Look/Talk/Kit actions each player gets per scene (default ACTIONS_PER_SCENE). The tutorial gives more, for players who like to dig. */
  actionsPerScene?: number;
  start: string;
  scenes: Scene[];
  /** Items the party can find in this adventure. */
  items?: Item[];
}

/** True when the party has this story flag, or carries an item with this id. */
export function hasFlag(state: { flags: string[]; kit?: string[] }, flag: string): boolean {
  return state.flags.includes(flag) || !!state.kit?.includes(flag);
}

/**
 * Returns a list of problems; empty means the module is playable. Pass the
 * party size to also check that no fight is too big for the party.
 */
export function validateModule(m: AdventureModule, partySize?: number): string[] {
  const errs: string[] = [];
  const ids = new Set<string>();
  for (const s of m.scenes) {
    if (ids.has(s.id)) errs.push(`Duplicate scene id ${s.id}`);
    ids.add(s.id);
  }
  if (!ids.has(m.start)) errs.push(`Start scene ${m.start} does not exist`);
  if (!m.scenes.some((s) => s.ending)) errs.push("No ending scene");
  for (const s of m.scenes) {
    if (s.ending && s.choices.length) errs.push(`Ending scene ${s.id} has choices`);
    if (s.fight) {
      if (s.ending) errs.push(`Fight scene ${s.id} cannot be an ending`);
      if (s.choices.length) errs.push(`Fight scene ${s.id} must have no choices (players pick plans)`);
      let total = 0;
      let xp = 0;
      for (const g of s.fight.enemies) {
        const mon = getMonster(g.monster);
        if (!mon) errs.push(`Unknown monster ${g.monster} in ${s.id}`);
        if (!Number.isInteger(g.count) || g.count < 1 || g.count > 6) errs.push(`Bad enemy count in ${s.id}`);
        total += g.count;
        xp += (mon?.xp ?? 0) * g.count;
      }
      if (total < 1 || total > 8) errs.push(`Fight ${s.id} needs 1 to 8 enemies`);
      if (partySize && xp > XP_BUDGET_PER_PC * partySize) {
        errs.push(`Fight ${s.id} is too hard: ${xp} XP of enemies for ${partySize} characters (max ${XP_BUDGET_PER_PC * partySize})`);
      }
      for (const [k, o] of Object.entries({ win: s.fight.win, lose: s.fight.lose, flee: s.fight.flee })) {
        if (o && !ids.has(o.goto)) errs.push(`Fight ${s.id} ${k} goes to missing scene ${o.goto}`);
      }
      continue;
    }
    if (!s.ending && s.choices.length < 2) errs.push(`Scene ${s.id} needs at least 2 choices`);
    if (!s.ending && !s.choices.some((c) => !c.classOnly && !c.requiresFlag)) {
      errs.push(`Scene ${s.id} has no choice everyone can pick`);
    }
    const cids = new Set<string>();
    for (const c of s.choices) {
      if (cids.has(c.id)) errs.push(`Duplicate choice ${s.id}/${c.id}`);
      cids.add(c.id);
      const outs = [c.success, c.failure].filter(Boolean) as Outcome[];
      for (const o of outs) {
        if (!ids.has(o.goto)) errs.push(`Choice ${s.id}/${c.id} goes to missing scene ${o.goto}`);
        if (o.effects?.damage && !DICE.test(o.effects.damage)) {
          errs.push(`Bad damage dice in ${s.id}/${c.id}`);
        }
        if (o.effects?.heal !== undefined && (o.effects.heal < 0 || o.effects.heal > 50)) errs.push(`Bad heal in ${s.id}/${c.id}`);
      }
      if (c.check) {
        if (!c.failure) errs.push(`Choice ${s.id}/${c.id} has a check but no failure outcome`);
        if (c.check.dc < 5 || c.check.dc > 25) errs.push(`DC out of range in ${s.id}/${c.id}`);
        if (!checkKindValid(c.check.kind)) errs.push(`Unknown check ${c.check.kind} in ${s.id}/${c.id}`);
      }
    }
  }
  errs.push(...validateProbes(m));
  return errs;
}

const DICE = /^\d{1,2}d\d{1,2}([+-]\d{1,2})?$/;

/** Look spots, Talk topics and items. */
function validateProbes(m: AdventureModule): string[] {
  const errs: string[] = [];
  const items = new Set<string>();
  for (const it of m.items ?? []) {
    if (items.has(it.id)) errs.push(`Duplicate item ${it.id}`);
    items.add(it.id);
    if (!it.name.trim()) errs.push(`Item ${it.id} has no name`);
    if (it.use?.heal !== undefined && (it.use.heal < 1 || it.use.heal > 20)) errs.push(`Bad heal on item ${it.id}`);
    if (it.use?.edge && !checkKindValid(it.use.edge)) errs.push(`Unknown check ${it.use.edge} on item ${it.id}`);
  }
  for (const s of m.scenes) {
    const probes = [...(s.look ?? []).map((p) => ["look", p] as const), ...(s.talk?.topics ?? []).map((p) => ["talk", p] as const)];
    if ((s.look?.length || s.talk) && (s.fight || s.ending)) errs.push(`Scene ${s.id}: no Look or Talk in fights or endings`);
    if (s.talk && !s.talk.npc.trim()) errs.push(`Scene ${s.id}: Talk needs an NPC name`);
    if (s.talk && s.talk.topics.length === 0) errs.push(`Scene ${s.id}: Talk needs topics`);
    const seen = new Set<string>();
    for (const [kind, p] of probes) {
      const where = `${s.id}/${kind}:${p.id}`;
      if (seen.has(`${kind}:${p.id}`)) errs.push(`Duplicate ${where}`);
      seen.add(`${kind}:${p.id}`);
      if (p.check) {
        if (!p.failure) errs.push(`${where} has a check but no failure`);
        if (!checkKindValid(p.check.kind)) errs.push(`Unknown check ${p.check.kind} in ${where}`);
        if (p.check.dc < 5 || p.check.dc > 25) errs.push(`DC out of range in ${where}`);
      }
      if (p.hidden !== undefined && (p.hidden < 8 || p.hidden > 20)) errs.push(`Hidden number out of range in ${where}`);
      for (const f of [p.success, p.failure].filter(Boolean) as Find[]) {
        if (f.item && !items.has(f.item)) errs.push(`${where} gives unknown item ${f.item}`);
        if (f.edge && !checkKindValid(f.edge)) errs.push(`${where} gives an edge on unknown check ${f.edge}`);
        if (f.damage && !DICE.test(f.damage)) errs.push(`Bad damage dice in ${where}`);
        if (f.damage && !p.risky) errs.push(`${where} can hurt but isn't marked risky`);
      }
    }
  }
  return errs;
}

/**
 * Every clue has to pay off: each flag a Look or Talk sets must be needed by a
 * choice or another Look/Talk somewhere, and each clue must come with a flag,
 * an item, an edge or scrip. Lore is its own reward. Returns problems.
 */
export function deadEnds(m: AdventureModule): string[] {
  const errs: string[] = [];
  const needed = new Set<string>();
  for (const s of m.scenes) {
    for (const c of s.choices) if (c.requiresFlag) needed.add(c.requiresFlag);
    for (const p of [...(s.look ?? []), ...(s.talk?.topics ?? [])]) if (p.requiresFlag) needed.add(p.requiresFlag);
  }
  for (const s of m.scenes) {
    for (const p of [...(s.look ?? []), ...(s.talk?.topics ?? [])]) {
      const f = p.success;
      if (f.setFlag && !needed.has(f.setFlag)) errs.push(`${s.id}/${p.id} sets flag ${f.setFlag}, but nothing uses it`);
      if (f.journal?.kind === "clue" && !f.setFlag && !f.item && !f.edge && !f.gold) {
        errs.push(`${s.id}/${p.id} gives a clue that leads nowhere (add a flag, item, edge or scrip, or make it lore)`);
      }
    }
  }
  return errs;
}

function checkKindValid(kind: string): boolean {
  if (kind.startsWith("save:")) return ["str", "dex", "con", "int", "wis", "cha"].includes(kind.slice(5));
  return kind in SKILLS;
}

// ----------------------------------------------------------------- state ---

export interface Seat {
  /** "u:<user id>" for a player, "c:<companion id>" for an AI companion. */
  id: string;
  sheet: CharacterSheet;
  personality?: Personality;
}

export interface AdventureState {
  sceneId: string;
  turn: number;
  hp: Record<string, number>;
  gold: number;
  flags: string[];
  overridesUsed: string[];
  finished: boolean;
  ending?: Scene["ending"];
  /** The fight in progress, if any. */
  fight?: FightState;
  /** Spell slots and other limited abilities, per seat. */
  res?: Record<string, Resources>;
  /** Seats knocked out at some point this adventure (each gets a scar). */
  knockouts?: string[];
  /** What the party has learned and found (see engine/explore.ts). */
  journal?: JournalEntry[];
  /** Item ids the party carries. */
  kit?: string[];
  /** Who owns each kit item (same order as kit): it goes home in their pack. "" = nobody. */
  kitOwners?: string[];
  /** Set when the adventure ends: what each player took home in their pack, and what didn't fit. */
  packResult?: Record<string, { kept: string[]; lost: string[] }>;
  /** Check kinds the party's next roll of has advantage. */
  edges?: string[];
  /** Look/Talk keys ("scene/look:id") and the seats that tried and failed them. */
  tried?: Record<string, string[]>;
  /** Look/Talk keys that are finished for the whole party (found, or the NPC clammed up). */
  solved?: string[];
  /** Look/Talk/Kit actions each seat has taken in the current scene. */
  spent?: Record<string, number>;
}

export interface JournalEntry {
  turn: number;
  kind: "clue" | "lore" | "item";
  text: string;
  /** Who found it (character name). */
  by: string;
}

export interface Vote {
  seatId: string;
  choiceId: string;
  override?: boolean;
}

export interface TurnLog {
  turn: number;
  sceneId: string;
  choiceId: string;
  choiceLabel: string;
  votes: { seatId: string; name: string; choiceId: string; auto: boolean }[];
  decidedBy: "majority" | "tie-break" | "override" | "plans";
  check?: { kind: string; dc: number; rolls: { name: string; roll: number; bonus: number; total: number }[]; success: boolean; advantage?: boolean };
  text: string;
  hpChanges: { name: string; delta: number; knockedOut: boolean }[];
  /** Fight turns: the blow-by-blow, and how it stands. */
  fight?: { lines: string[]; rolls?: Record<number, import("./combat").FightRoll>; result: "ongoing" | "won" | "lost" | "fled"; enemies: { key?: string; name: string; hp: number; maxHp: number }[]; target?: string };
}

export function newState(m: AdventureModule, seats: Seat[]): AdventureState {
  const start = getScene(m, m.start);
  return {
    sceneId: m.start,
    turn: 1,
    hp: Object.fromEntries(seats.map((s) => [s.id, s.sheet.maxHp])),
    gold: 0,
    flags: [],
    overridesUsed: [],
    finished: false,
    res: Object.fromEntries(seats.map((s) => [s.id, initResources(s.sheet)])),
    knockouts: [],
    ...(start.fight ? { fight: initFight(start.id, start.fight, seats.length) } : {}),
  };
}

/** What a seat can pick this turn: story choices, or fight plans. */
export function optionsFor(
  scene: Scene,
  state: AdventureState,
  seat: Seat,
): { id: string; label: string; sub?: string; classOnly?: string; check?: Check }[] {
  if (scene.fight) return plansFor(seat, scene.fight);
  return choicesFor(scene, state, seat);
}

export function getScene(m: AdventureModule, id: string): Scene {
  const s = m.scenes.find((x) => x.id === id);
  if (!s) throw new Error(`Missing scene ${id}`);
  return s;
}

/** The choices a given seat may pick right now. */
export function choicesFor(scene: Scene, state: AdventureState, seat: Seat): Choice[] {
  return scene.choices.filter(
    (c) => (!c.classOnly || c.classOnly === seat.sheet.classId) && (!c.requiresFlag || hasFlag(state, c.requiresFlag)),
  );
}

/** How an AI companion votes: prefer choices that match its personality, else random. */
export function companionVote(scene: Scene, state: AdventureState, seat: Seat, rng: Rng): string {
  const options = choicesFor(scene, state, seat);
  const liked = options.filter((c) => seat.personality && c.tags?.includes(seat.personality));
  const pool = liked.length ? liked : options;
  return pool[Math.floor(rng() * pool.length)].id;
}

function checkBonus(sheet: CharacterSheet, kind: string): number {
  if (kind.startsWith("save:")) return sheet.saves[kind.slice(5) as Ability].bonus;
  return sheet.skills.find((s) => s.id === (kind as SkillId))!.bonus;
}

export function checkName(kind: string): string {
  if (kind.startsWith("save:")) return `${kind.slice(5).toUpperCase()} save`;
  return SKILLS[kind as SkillId]?.name ?? kind;
}

/**
 * Resolve one turn. Pure function: same inputs (including seed) give the same
 * result, so any turn can be replayed and audited.
 */
export function resolveTurn(args: {
  module: AdventureModule;
  state: AdventureState;
  seats: Seat[];
  votes: Vote[];
  seed: string;
}): { state: AdventureState; log: TurnLog } {
  const { module: m, seats } = args;
  const state: AdventureState = structuredClone(args.state);
  if (state.finished) throw new Error("Adventure is over");
  const rng = makeRng(seedFrom(args.seed));
  const scene = getScene(m, state.sceneId);
  const awake = seats.filter((s) => (state.hp[s.id] ?? 0) > 0);
  const voters = awake.length ? awake : seats;
  if (scene.fight) return resolveFight(m, scene, state, seats, awake, args.votes, rng);

  // 1. Collect one valid vote per conscious seat. Missing votes: companions
  //    choose by personality; absent players go with the group (no vote).
  const logVotes: TurnLog["votes"] = [];
  const counted: Vote[] = [];
  for (const seat of voters) {
    const v = args.votes.find((x) => x.seatId === seat.id);
    const allowed = choicesFor(scene, state, seat);
    if (v && allowed.some((c) => c.id === v.choiceId)) {
      const canOverride = !!v.override && !state.overridesUsed.includes(seat.id);
      counted.push({ ...v, override: canOverride });
      logVotes.push({ seatId: seat.id, name: seat.sheet.name, choiceId: v.choiceId, auto: false });
    } else if (seat.id.startsWith("c:")) {
      const choiceId = companionVote(scene, state, seat, rng);
      counted.push({ seatId: seat.id, choiceId });
      logVotes.push({ seatId: seat.id, name: seat.sheet.name, choiceId, auto: true });
    }
  }

  // 2. Decide. An override beats the vote (random among several overrides).
  let chosenId: string;
  let decidedBy: TurnLog["decidedBy"];
  const overrides = counted.filter((v) => v.override);
  if (overrides.length) {
    const o = overrides[Math.floor(rng() * overrides.length)];
    chosenId = o.choiceId;
    decidedBy = "override";
    state.overridesUsed.push(o.seatId);
  } else if (counted.length) {
    const tally = new Map<string, number>();
    for (const v of counted) tally.set(v.choiceId, (tally.get(v.choiceId) ?? 0) + 1);
    const top = Math.max(...tally.values());
    const leaders = [...tally.entries()].filter(([, n]) => n === top).map(([id]) => id);
    chosenId = leaders[Math.floor(rng() * leaders.length)];
    decidedBy = leaders.length > 1 ? "tie-break" : "majority";
  } else {
    // Nobody voted at all: the party takes the first open choice.
    chosenId = scene.choices.find((c) => !c.classOnly && !c.requiresFlag)!.id;
    decidedBy = "tie-break";
  }
  const choice = scene.choices.find((c) => c.id === chosenId)!;

  // 3. Dice.
  let outcome = choice.success;
  let checkLog: TurnLog["check"];
  let roller: Seat | undefined;
  if (choice.check) {
    const { kind, dc, who } = choice.check;
    const rollers =
      who === "best"
        ? [voters.reduce((a, b) => (checkBonus(b.sheet, kind) > checkBonus(a.sheet, kind) ? b : a))]
        : voters;
    // An edge (a clue, a tool) gives advantage on this kind of roll, once.
    const advantage = !!state.edges?.includes(kind);
    if (advantage) state.edges = state.edges!.filter((e) => e !== kind);
    const rolls = rollers.map((s) => {
      const r = rollD20(rng, advantage ? "advantage" : "normal").kept;
      const bonus = checkBonus(s.sheet, kind);
      return { name: s.sheet.name, roll: r, bonus, total: r + bonus };
    });
    const passes = rolls.filter((r) => r.total >= dc).length;
    const success = who === "best" ? passes === 1 : passes * 2 >= rolls.length;
    checkLog = { kind, dc, rolls, success, ...(advantage ? { advantage } : {}) };
    if (!success) outcome = choice.failure!;
    roller = rollers[0];
  }

  // 4. Effects.
  const hpChanges: TurnLog["hpChanges"] = [];
  const fx = outcome.effects;
  if (fx?.damage) {
    const targets = fx.damageTo === "roller" && roller ? [roller] : voters;
    for (const t of targets) {
      const dmg = Math.max(0, roll(rng, fx.damage).total);
      state.hp[t.id] = Math.max(0, state.hp[t.id] - dmg);
      hpChanges.push({ name: t.sheet.name, delta: -dmg, knockedOut: state.hp[t.id] === 0 });
      if (state.hp[t.id] === 0) (state.knockouts ??= []).includes(t.id) || state.knockouts!.push(t.id);
    }
  }
  if (fx?.heal) {
    for (const t of seats) {
      const before = state.hp[t.id];
      state.hp[t.id] = Math.min(t.sheet.maxHp, before + fx.heal);
      if (state.hp[t.id] !== before) hpChanges.push({ name: t.sheet.name, delta: state.hp[t.id] - before, knockedOut: false });
    }
  }
  if (fx?.rest) for (const c of applyRest(fx.rest, seats, state)) hpChanges.push({ ...c, knockedOut: false });
  if (fx?.gold) state.gold = Math.max(0, state.gold + fx.gold);
  if (fx?.setFlag && !state.flags.includes(fx.setFlag)) state.flags.push(fx.setFlag);

  // 5. Move on. Everyone knocked out, or out of turns, ends the adventure.
  const log: TurnLog = {
    turn: state.turn,
    sceneId: scene.id,
    choiceId: choice.id,
    choiceLabel: choice.label,
    votes: logVotes,
    decidedBy,
    check: checkLog,
    text: outcome.text,
    hpChanges,
  };
  return advance(m, state, seats, log, outcome.goto);
}

/**
 * Move to the next scene and check for the end of the adventure. Outside a
 * fight, anyone knocked out comes round with 1 HP once the danger passes.
 */
function advance(m: AdventureModule, state: AdventureState, seats: Seat[], log: TurnLog, goto: string) {
  state.turn += 1;
  // A new scene: everyone gets their Look/Talk actions back.
  if (goto !== state.sceneId) state.spent = {};
  state.sceneId = goto;
  const next = getScene(m, state.sceneId);
  const allDown = seats.every((s) => state.hp[s.id] === 0);
  if (!state.fight && !allDown) {
    for (const s of seats) {
      if (state.hp[s.id] === 0) {
        state.hp[s.id] = 1;
        log.text += ` ${s.sheet.name} comes round with 1 HP.`;
      }
    }
  }
  if (next.fight && !state.fight && !next.ending) state.fight = initFight(next.id, next.fight, seats.length);
  if (next.ending) {
    state.finished = true;
    state.ending = next.ending;
  } else if (allDown) {
    state.finished = true;
    state.ending = "defeat";
  } else if (state.turn > m.maxTurns) {
    state.finished = true;
    state.ending = "neutral";
  }
  return { state, log };
}

/** A fight turn: everyone's plan is used (no vote), then rounds are played. */
function resolveFight(
  m: AdventureModule,
  scene: Scene,
  state: AdventureState,
  seats: Seat[],
  awake: Seat[],
  votes: Vote[],
  rng: Rng,
): { state: AdventureState; log: TurnLog } {
  const spec = scene.fight!;
  state.fight ??= initFight(scene.id, spec, seats.length);
  const plans = new Map<string, string>();
  const logVotes: TurnLog["votes"] = [];
  for (const seat of awake) {
    const v = votes.find((x) => x.seatId === seat.id);
    const allowed = plansFor(seat, spec).map((p) => p.id);
    let plan: string;
    let auto = false;
    if (v && allowed.includes(v.choiceId)) plan = v.choiceId;
    else if (seat.id.startsWith("c:")) {
      plan = companionPlan(seat, spec, state, rng);
      auto = true;
    } else {
      plan = ABSENT_PLAN;
      auto = true;
    }
    plans.set(seat.id, plan);
    logVotes.push({ seatId: seat.id, name: seat.sheet.name, choiceId: plan, auto });
  }
  const fightBefore = state.fight;
  const r = runFightTurn({ spec, state, seats, plans, rng });
  const outcome = r.result === "won" ? spec.win : r.result === "lost" ? spec.lose : r.result === "fled" ? spec.flee! : undefined;
  const fightAfter = state.fight ?? fightBefore;
  const enemies = fightAfter.enemies.map((e) => ({ key: e.key, name: e.name, hp: e.hp, maxHp: e.maxHp }));
  const log: TurnLog = {
    turn: state.turn,
    sceneId: scene.id,
    choiceId: "fight",
    choiceLabel: r.result === "fled" ? "Retreat" : "Fight",
    votes: logVotes,
    decidedBy: "plans",
    text: outcome?.text ?? "The fight goes on.",
    hpChanges: r.hpChanges,
    fight: { lines: r.lines, rolls: r.rolls, result: r.result, enemies, target: fightAfter.target },
  };
  if (outcome?.effects?.gold) state.gold = Math.max(0, state.gold + outcome.effects.gold);
  if (outcome?.effects?.setFlag && !state.flags.includes(outcome.effects.setFlag)) state.flags.push(outcome.effects.setFlag);
  if (outcome?.effects?.heal) for (const s of seats) state.hp[s.id] = Math.min(s.sheet.maxHp, state.hp[s.id] + outcome.effects.heal);
  if (outcome?.effects?.rest) applyRest(outcome.effects.rest, seats, state);
  return advance(m, state, seats, log, outcome ? outcome.goto : scene.id);
}

/** The picture to show for a scene, given what the party has done so far. */
export function sceneArt(scene: Scene, state: { flags: string[] }): string {
  return scene.flagArt && state.flags.includes(scene.flagArt.flag) ? scene.flagArt.art : scene.art;
}
