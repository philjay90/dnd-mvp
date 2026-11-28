/**
 * Fights. Each player picks a PLAN for the turn (not a vote: everyone's plan
 * is used), then the engine plays rounds by simplified SRD 5.2 rules until a
 * decision point: someone is knocked out, the boss falls, the fight ends, or
 * three rounds pass. That keeps a fight to about 1 to 3 turns.
 *
 * Nobody dies. A character at 0 HP is knocked out until the fight ends, then
 * gets up with 1 HP; the adventure records it and the character gains a scar.
 *
 * Simplifications (flagged for Phil): no map or movement, one initiative roll
 * per round, no concentration, monster riders (poison etc.) left out, spells
 * limited to the ones the plans below use.
 */
import { roll, rollD20, rollDie, type Rng } from "./dice";
import type { CharacterSheet } from "./character";
import type { Personality } from "./companions";
import { getMonster } from "./srd/monsters";
import type { AdventureState, Outcome, Seat } from "./adventure";

// ---------------------------------------------------------------- format ---

export interface FightSpec {
  enemies: { monster: string; name?: string; count: number; boss?: boolean }[];
  /** Where the story goes when every enemy is down. */
  win: Outcome;
  /** Where it goes when the whole party is knocked out. */
  lose: Outcome;
  /** If set, the party may retreat (majority of plans) and goes here. */
  flee?: Outcome;
}

export interface Enemy {
  key: string;
  name: string;
  monster: string;
  hp: number;
  maxHp: number;
  boss?: boolean;
}

export interface FightState {
  sceneId: string;
  enemies: Enemy[];
  round: number;
  blessed: boolean;
  /** The enemy the party is currently working on (last one hit and still standing). */
  target?: string;
}

/** Limited-use abilities, per seat, for the whole adventure (rests restore them). */
export interface Resources {
  slots: Record<string, number>;
  secondWind: number;
  actionSurge: number;
  channel: number;
}

export interface Plan {
  id: string;
  label: string;
  sub: string;
  classOnly?: string;
  tags: Personality[];
}

export const PLANS: Plan[] = [
  { id: "attack", label: "Fight the nearest enemy", sub: "Your best attack, every round.", tags: ["bold", "greedy"] },
  { id: "focus", label: "Gang up on the toughest enemy", sub: "Everyone on this plan hits the same big target.", tags: ["bold"] },
  { id: "defend", label: "Defend yourself", sub: "Dodge: attacks against you are harder, but you don't attack.", tags: ["cautious"] },
  { id: "retreat", label: "Retreat", sub: "If most of the party picks this, you all flee. Enemies get a parting swing.", tags: ["cautious", "sly"] },
  { id: "surge", label: "All-out assault", sub: "Overdrive: two attacks in the first round, then keep swinging at the toughest enemy.", classOnly: "fighter", tags: ["bold"] },
  { id: "guard", label: "Guard the weakest ally", sub: "Fight, and draw attacks away from whoever is most hurt.", classOnly: "fighter", tags: ["kind", "cautious"] },
  { id: "sneak", label: "Strike from cover", sub: "Aim carefully at the most hurt enemy (Sneak Attack). Enemies notice you less.", classOnly: "rogue", tags: ["sly", "greedy"] },
  { id: "heal", label: "Keep everyone standing", sub: "Heal anyone who drops or is badly hurt (uses charge cells). Otherwise Nanite Sting.", classOnly: "cleric", tags: ["kind", "cautious"] },
  { id: "bless", label: "Stim the crew, then fight", sub: "Combat Stims: allies add 1d4 to attacks for the rest of the fight (1 cell).", classOnly: "cleric", tags: ["bold", "kind"] },
  { id: "blast", label: "Unleash hacks", sub: "Triple Arc or Seeker Darts on the weakest enemies (uses cells), then Overload.", classOnly: "wizard", tags: ["bold", "curious"] },
  { id: "burn", label: "Arc Burst on the crowd", sub: "Electricity arcs through up to 3 enemies at once (1 cell), then Overload.", classOnly: "wizard", tags: ["bold", "curious"] },
];

export function plansFor(seat: Seat, spec: FightSpec): Plan[] {
  return PLANS.filter(
    (p) => (!p.classOnly || p.classOnly === seat.sheet.classId) && (p.id !== "retreat" || !!spec.flee),
  );
}

/** Missing players take a safe action (the spec's default: Dodge). */
export const ABSENT_PLAN = "defend";

/** AI companions: prefer their class's plans that suit their personality. */
export function companionPlan(seat: Seat, spec: FightSpec, state: AdventureState, rng: Rng): string {
  const options = plansFor(seat, spec).filter((p) => p.id !== "retreat" || hurt(seat, state) < 0.25);
  const liked = options.filter((p) => seat.personality && p.tags.includes(seat.personality));
  const classy = liked.filter((p) => p.classOnly);
  const pool = classy.length ? classy : liked.length ? liked : options.filter((p) => p.id === "attack");
  return pool[Math.floor(rng() * pool.length)].id;
}

function hurt(seat: Seat, state: AdventureState) {
  return (state.hp[seat.id] ?? 0) / seat.sheet.maxHp;
}

// ----------------------------------------------------------------- setup ---

/**
 * Set up a fight. Fights are written for 4 characters; smaller parties face
 * fewer enemies and a boss with less HP (our own balance rule, not the SRD's).
 */
export function initFight(sceneId: string, spec: FightSpec, partySize = 4): FightState {
  const scale = Math.min(1, Math.max(0.5, partySize / 4));
  const enemies: Enemy[] = [];
  for (const group of spec.enemies) {
    const m = getMonster(group.monster);
    if (!m) throw new Error(`Unknown monster ${group.monster}`);
    const base = group.name || m.name;
    const count = Math.max(1, Math.ceil(group.count * scale));
    const hp = group.boss ? Math.max(1, Math.round(m.hp * scale ** 1.5)) : m.hp;
    for (let i = 0; i < count; i++) {
      enemies.push({
        key: `${group.monster}-${enemies.length}`,
        name: count > 1 ? `${base} ${i + 1}` : base,
        monster: m.id,
        hp,
        maxHp: hp,
        boss: group.boss,
      });
    }
  }
  return { sceneId, enemies, round: 0, blessed: false };
}

export function initResources(sheet: CharacterSheet): Resources {
  const slots: Record<string, number> = {};
  for (const s of sheet.spellcasting?.slots ?? []) slots[String(s.level)] = s.count;
  return {
    slots,
    secondWind: sheet.classId === "fighter" ? 2 : 0,
    actionSurge: sheet.classId === "fighter" ? 1 : 0,
    channel: sheet.classId === "cleric" ? 2 : 0,
  };
}

/** Short rest: some HP back, short-rest abilities back. Long rest: everything. */
export function applyRest(kind: "short" | "long", seats: Seat[], state: AdventureState): { name: string; delta: number }[] {
  const out: { name: string; delta: number }[] = [];
  state.res ??= {};
  for (const s of seats) {
    const before = state.hp[s.id] ?? 0;
    const fresh = initResources(s.sheet);
    const res = (state.res[s.id] ??= fresh);
    if (kind === "long") {
      state.hp[s.id] = s.sheet.maxHp;
      state.res[s.id] = fresh;
    } else {
      // One Hit Die's average plus Constitution, at least 1.
      const hitDie = { fighter: 10, rogue: 8, cleric: 8, wizard: 6 }[s.sheet.classId] ?? 8;
      state.hp[s.id] = Math.min(s.sheet.maxHp, before + Math.max(1, hitDie / 2 + 1 + s.sheet.mods.con));
      res.actionSurge = fresh.actionSurge;
      res.channel = fresh.channel;
      res.secondWind = Math.min(fresh.secondWind, res.secondWind + 1);
      if (s.sheet.classId === "wizard") res.slots["1"] = Math.min(fresh.slots["1"] ?? 0, (res.slots["1"] ?? 0) + 1);
    }
    if (state.hp[s.id] !== before) out.push({ name: s.sheet.name, delta: state.hp[s.id] - before });
  }
  return out;
}

// ------------------------------------------------------------------ play ---

/** At most this many rounds per turn, fewer if a decision point comes up. */
export const ROUNDS_PER_TURN = 2;

/** One d20 roll behind a fight line, so the screen can roll it in front of the player. */
export interface FightRoll {
  /** Who rolled ("Wren", "Raider 2"). */
  who: string;
  /** "attack" against armour, or a saving throw against a hack. */
  kind: "attack" | "save";
  roll: number;
  bonus: number;
  total: number;
  /** The number to reach (AC or save DC). */
  vs: number;
  /** Did the roller succeed (hit, or save)? */
  ok: boolean;
}

export interface FightTurnResult {
  result: "ongoing" | "won" | "lost" | "fled";
  lines: string[];
  /** Rolls keyed by the index of the line they decide. */
  rolls: Record<number, FightRoll>;
  hpChanges: { name: string; delta: number; knockedOut: boolean }[];
}

/**
 * Play up to three rounds of the current fight. Mutates `state` (HP, enemy HP,
 * resources, knock-outs). Pure apart from that: same seed, same fight.
 */
export function runFightTurn(args: {
  spec: FightSpec;
  state: AdventureState;
  seats: Seat[];
  plans: Map<string, string>;
  rng: Rng;
}): FightTurnResult {
  const { spec, state, seats, plans, rng } = args;
  const fight = state.fight!;
  state.res ??= {};
  for (const s of seats) state.res[s.id] ??= initResources(s.sheet);
  state.knockouts ??= [];
  const lines: string[] = [];
  const rolls: Record<number, FightRoll> = {};
  /** Attach a roll to the next line pushed. */
  const noteRoll = (r: FightRoll) => { rolls[lines.length] = r; };
  const startHp = Object.fromEntries(seats.map((s) => [s.id, state.hp[s.id] ?? 0]));
  const up = () => seats.filter((s) => (state.hp[s.id] ?? 0) > 0);
  const alive = () => fight.enemies.filter((e) => e.hp > 0);
  const planOf = (s: Seat) => plans.get(s.id) ?? ABSENT_PLAN;

  const surgedThisTurn = new Set<string>();
  let dodging = new Set<string>();
  let guard: Seat | undefined;
  let guarded: Seat | undefined;

  // Retreat: a majority of conscious characters chose it.
  const voters = up();
  const retreaters = voters.filter((s) => planOf(s) === "retreat");
  if (spec.flee && voters.length && retreaters.length * 2 > voters.length) {
    lines.push("The party breaks off and runs!");
    for (const e of alive()) monsterAttacks(e, 1, false);
    return finish("fled");
  }

  for (let r = 0; r < ROUNDS_PER_TURN; r++) {
    fight.round += 1;
    lines.push(`Round ${fight.round}.`);
    const koBefore = up().length;
    const bossAlive = alive().some((e) => e.boss);
    const bossFresh = alive().some((e) => e.boss && e.hp * 2 > e.maxHp);
    const healthyBefore = up().filter((s) => hurt(s, state) > 0.5).length;
    dodging = new Set(up().filter((s) => ["defend", "retreat"].includes(planOf(s))).map((s) => s.id));
    const g = up().find((s) => planOf(s) === "guard");
    guard = g;
    guarded = g
      ? up()
          .filter((s) => s.id !== g.id)
          .sort((a, b) => hurt(a, state) - hurt(b, state))[0]
      : undefined;

    // Initiative for this round.
    const order: ({ kind: "pc"; seat: Seat } | { kind: "enemy"; enemy: Enemy })[] = [
      ...seats.map((seat) => ({ kind: "pc" as const, seat, init: rollDie(rng, 20) + seat.sheet.initiative })),
      ...fight.enemies.map((enemy) => ({ kind: "enemy" as const, enemy, init: rollDie(rng, 20) + getMonster(enemy.monster)!.dexSave })),
    ].sort((a, b) => b.init - a.init);

    for (const actor of order) {
      if (!alive().length || !up().length) break;
      if (actor.kind === "pc") {
        if ((state.hp[actor.seat.id] ?? 0) > 0) pcActs(actor.seat, planOf(actor.seat));
      } else if (actor.enemy.hp > 0) {
        monsterAttacks(actor.enemy, getMonster(actor.enemy.monster)!.attacks, true);
      }
    }

    if (!alive().length) return finish("won");
    if (!up().length) return finish("lost");
    // Decision points: hand control back to the players.
    const someoneDropped = up().length < koBefore;
    const bossFell = bossAlive && !alive().some((e) => e.boss);
    const bossBloodied = bossFresh && !alive().some((e) => e.boss && e.hp * 2 > e.maxHp);
    const someoneHurt = up().filter((s) => hurt(s, state) > 0.5).length < healthyBefore;
    if (someoneDropped || bossFell || bossBloodied || someoneHurt) {
      const why = someoneDropped ? "Someone is down! What now?" : bossBloodied ? "The enemy is bloodied!" : someoneHurt ? "The party is getting hurt." : "";
      if (why) lines.push(why);
      break;
    }

  }
  return finish("ongoing");

  // ---- helpers (use the current round's dodging/guard) ----
  function monsterAttacks(e: Enemy, n: number, allowRedirect: boolean) {
    const m = getMonster(e.monster)!;
    for (let i = 0; i < n; i++) {
      let target = pickPcTarget();
      if (!target) return;
      if (allowRedirect && guard && guarded && target.id === guarded.id && (state.hp[guard.id] ?? 0) > 0 && rng() < 0.5) {
        target = guard;
        lines.push(`${guard.sheet.name} steps in front of ${guarded.sheet.name}.`);
      }
      const mode = dodging.has(target.id) ? "disadvantage" : "normal";
      const d = rollD20(rng, mode).kept;
      let ac = target.sheet.ac;
      const total = d + m.toHit;
      // Wizard's Shield reaction: +5 AC against a hit that +5 would stop.
      const res = state.res![target.id];
      if (d !== 20 && total >= ac && total < ac + 5 && target.sheet.classId === "wizard" && (res.slots["1"] ?? 0) > 0) {
        res.slots["1"] -= 1;
        ac += 5;
        lines.push(`${target.sheet.name} throws up a Deflector!`);
      }
      const enemyHits = !(d === 1 || (d !== 20 && total < ac));
      noteRoll({ who: e.name, kind: "attack", roll: d, bonus: m.toHit, total, vs: ac, ok: enemyHits });
      if (!enemyHits) {
        lines.push(`${e.name} ${m.attackName} at ${target.sheet.name} and misses.`);
        continue;
      }
      const dmg = damageRoll(m.damage, d === 20);
      hitPc(target, dmg, `${e.name} ${m.attackName} ${target.sheet.name} for ${dmg}${d === 20 ? " (critical!)" : ""}.`);
    }
  }

  function pickPcTarget(): Seat | undefined {
    const pool = up();
    if (!pool.length) return undefined;
    const weights = pool.map((s) => {
      let w = 1;
      if (s.sheet.role === "front" || s.sheet.classId === "fighter") w *= 2;
      if (planOf(s) === "sneak") w *= 0.5;
      if (planOf(s) === "guard") w *= 1.5;
      return w;
    });
    let x = rng() * weights.reduce((a, b) => a + b, 0);
    for (let i = 0; i < pool.length; i++) {
      x -= weights[i];
      if (x <= 0) return pool[i];
    }
    return pool[pool.length - 1];
  }

  function hitPc(target: Seat, dmg: number, line: string) {
    state.hp[target.id] = Math.max(0, (state.hp[target.id] ?? 0) - dmg);
    lines.push(line);
    if (state.hp[target.id] === 0) {
      lines.push(`${target.sheet.name} is knocked out!`);
      if (!state.knockouts!.includes(target.id)) state.knockouts!.push(target.id);
    }
  }

  function pcActs(seat: Seat, plan: string) {
    const res = state.res![seat.id];
    const sheet = seat.sheet;
    const name = sheet.name;

    // Fighter: Second Wind when badly hurt (bonus action).
    if (sheet.classId === "fighter" && res.secondWind > 0 && hurt(seat, state) < 0.5) {
      res.secondWind -= 1;
      const h = roll(rng, `1d10+${sheet.level}`).total;
      heal(seat, h, `${name}'s frame runs a Frame Repair (+${h} HP).`);
    }

    if (plan === "defend" || plan === "retreat") {
      lines.push(plan === "retreat" ? `${name} looks for a way out and keeps their guard up.` : `${name} keeps their guard up.`);
      return;
    }

    if (sheet.classId === "cleric" && plan === "heal") {
      const down = seats.find((s) => (state.hp[s.id] ?? 0) === 0);
      const slot = useSlot(res, [1, 2]);
      if (down && slot) {
        // Healing Word (bonus action), then still attack.
        const h = roll(rng, `2d4+${sheet.mods.wis}`).total + 2 + slot;
        heal(down, h, `${name} fires a Remote Revive: ${down.sheet.name} is back up (+${h} HP)!`);
        attackWithBest(seat, nearest());
        return;
      }
      if (slot) res.slots[String(slot)] += 1; // not used after all
      const low = up()
        .filter((s) => hurt(s, state) < 0.5)
        .sort((a, b) => hurt(a, state) - hurt(b, state))[0];
      const slot2 = low ? useSlot(res, [1, 2]) : undefined;
      if (low && slot2) {
        const h = roll(rng, `${slot2 * 2}d8+${sheet.mods.wis}`).total + 2 + slot2;
        heal(low, h, `${name} patches up ${low.sheet.name} (+${h} HP).`);
        return;
      }
      attackWithBest(seat, nearest());
      return;
    }

    if (sheet.classId === "cleric" && plan === "bless" && !fight.blessed && useSlot(res, [1])) {
      fight.blessed = true;
      lines.push(`${name} hands out Combat Stims. The crew fights sharper (+1d4 to attacks).`);
      return;
    }

    if (sheet.classId === "wizard" && plan === "blast") {
      if (useSlot(res, [2])) {
        lines.push(`${name} fires a Triple Arc!`);
        for (let i = 0; i < 3; i++) {
          const t = weakest();
          if (!t) break;
          spellAttack(seat, t, "2d6", "arc");
        }
        return;
      }
      if (useSlot(res, [1])) {
        lines.push(`${name} launches Seeker Darts!`);
        for (let i = 0; i < 3; i++) {
          const t = weakest();
          if (!t) break;
          hitEnemy(t, roll(rng, "1d4+1").total, `A dart strikes ${t.name}`);
        }
        return;
      }
    }

    if (sheet.classId === "wizard" && plan === "burn") {
      const slot = useSlot(res, [1, 2]);
      if (slot) {
        lines.push(`${name} sets off an Arc Burst!`);
        const dc = sheet.spellcasting!.saveDc;
        for (const t of alive().slice(0, 3)) {
          const m = getMonster(t.monster)!;
          const dmg = roll(rng, `${slot + 2}d6`).total;
          const saved = rollDie(rng, 20) + m.dexSave >= dc;
          hitEnemy(t, saved ? Math.floor(dmg / 2) : dmg, `Flames ${saved ? "graze" : "engulf"} ${t.name}`);
        }
        return;
      }
    }

    const target = plan === "focus" || plan === "surge" ? strongest() : plan === "sneak" ? weakest() : nearest();
    if (!target) return;
    const swings = plan === "surge" && res.actionSurge > 0 && !surgedThisTurn.has(seat.id) ? 2 : 1;
    if (swings === 2) {
      res.actionSurge -= 1;
      surgedThisTurn.add(seat.id);
      lines.push(`${name} hits Overdrive!`);
    }
    for (let i = 0; i < swings; i++) {
      const t = target.hp > 0 ? target : nearest();
      if (!t) break;
      attackWithBest(seat, t, plan === "sneak");
    }
  }

  function attackWithBest(seat: Seat, target: Enemy | undefined, advantage = false) {
    if (!target) return;
    const sheet = seat.sheet;
    const atk = bestAttack(sheet);
    if (atk.range?.includes("save")) {
      // Sacred Flame: Dexterity save, no attack roll.
      const m = getMonster(target.monster)!;
      const dc = sheet.spellcasting?.saveDc ?? 10;
      const sd = rollDie(rng, 20);
      const saved = sd + m.dexSave >= dc;
      noteRoll({ who: target.name, kind: "save", roll: sd, bonus: m.dexSave, total: sd + m.dexSave, vs: dc, ok: saved });
      if (saved) lines.push(`${target.name} dodges ${sheet.name}'s ${atk.name}.`);
      else hitEnemy(target, damageRoll(atk.damage, false), `${sheet.name}'s ${atk.name} sears ${target.name}`);
      return;
    }
    const d = rollD20(rng, advantage ? "advantage" : "normal").kept;
    const bless = fight.blessed ? rollDie(rng, 4) : 0;
    const m = getMonster(target.monster)!;
    const critOn = sheet.classId === "fighter" ? 19 : 20;
    const crit = d >= critOn;
    const hit = crit || (d !== 1 && d + atk.toHit + bless >= m.ac);
    noteRoll({ who: sheet.name, kind: "attack", roll: d, bonus: atk.toHit + bless, total: d + atk.toHit + bless, vs: m.ac, ok: hit });
    if (!hit) {
      // Evoker's Potent Cantrip: half damage on a missed cantrip.
      if (atk.spell && sheet.classId === "wizard") {
        hitEnemy(target, Math.floor(damageRoll(atk.damage, false) / 2), `${sheet.name}'s ${atk.name} glances off ${target.name}`);
      } else {
        lines.push(`${sheet.name} swings at ${target.name} and misses.`);
      }
      return;
    }
    let dmg = damageRoll(atk.damage, crit);
    let extra = "";
    // Rogue Sneak Attack: advantage, or an ally is in the fight with them.
    if (sheet.classId === "rogue" && (advantage || up().length > 1)) {
      dmg += roll(rng, crit ? "4d6" : "2d6").total;
      extra = " (Sneak Attack)";
    }
    hitEnemy(target, dmg, `${sheet.name} hits ${target.name} with ${atk.name}${extra}${crit ? ", a critical hit" : ""}`);
  }

  function spellAttack(seat: Seat, target: Enemy, dice: string, what: string) {
    const sc = seat.sheet.spellcasting!;
    const d = rollD20(rng).kept;
    const m = getMonster(target.monster)!;
    const bonus = sc.attack + (fight.blessed ? rollDie(rng, 4) : 0);
    const spellHit = d === 20 || (d !== 1 && d + bonus >= m.ac);
    noteRoll({ who: seat.sheet.name, kind: "attack", roll: d, bonus, total: d + bonus, vs: m.ac, ok: spellHit });
    if (spellHit) {
      hitEnemy(target, damageRoll(dice, d === 20), `A ${what} hits ${target.name}`);
    } else {
      lines.push(`A ${what} misses ${target.name}.`);
    }
  }

  function hitEnemy(t: Enemy, dmg: number, text: string) {
    t.hp = Math.max(0, t.hp - dmg);
    if (t.hp > 0) fight.target = t.key;
    else if (fight.target === t.key) fight.target = undefined;
    lines.push(`${text} for ${dmg}.${t.hp === 0 ? ` ${t.name} falls!` : ""}`);
  }

  // ---- helpers shared by all rounds ----
  function heal(s: Seat, amount: number, text: string) {
    state.hp[s.id] = Math.min(s.sheet.maxHp, (state.hp[s.id] ?? 0) + amount);
    lines.push(text);
  }
  function nearest() {
    return alive()[0];
  }
  function weakest() {
    return [...alive()].sort((a, b) => a.hp - b.hp)[0];
  }
  function strongest() {
    return [...alive()].sort((a, b) => b.hp - a.hp)[0];
  }
  function damageRoll(expr: string, crit: boolean) {
    const r = roll(rng, expr);
    const extra = crit ? roll(rng, expr.replace(/[+-]\d+$/, "")).total : 0;
    return Math.max(1, r.total + extra);
  }
  function useSlot(res: Resources, levels: number[]): number | undefined {
    for (const l of levels) {
      if ((res.slots[String(l)] ?? 0) > 0) {
        res.slots[String(l)] -= 1;
        return l;
      }
    }
    return undefined;
  }
  function finish(result: FightTurnResult["result"]): FightTurnResult {
    if (result === "won" || result === "fled") {
      // Knocked-out characters get back up once the danger has passed.
      for (const s of seats) {
        if ((state.hp[s.id] ?? 0) === 0) {
          state.hp[s.id] = 1;
          lines.push(`${s.sheet.name} comes round with 1 HP, and a new scar.`);
        }
      }
      state.fight = undefined;
    }
    if (result === "lost") state.fight = undefined;
    if (result === "won") lines.push("The fight is won!");
    const hpChanges = seats
      .filter((s) => (state.hp[s.id] ?? 0) !== startHp[s.id])
      .map((s) => ({ name: s.sheet.name, delta: (state.hp[s.id] ?? 0) - startHp[s.id], knockedOut: (state.hp[s.id] ?? 0) === 0 }));
    return { result, lines, rolls, hpChanges };
  }
}

/** The attack a character uses by default: highest expected damage. */
export function bestAttack(sheet: CharacterSheet) {
  const avg = (dmg: string) => {
    const m = /^(\d+)d(\d+)([+-]\d+)?$/.exec(dmg);
    return m ? (Number(m[1]) * (Number(m[2]) + 1)) / 2 + Number(m[3] ?? 0) : 0;
  };
  // Melee and cantrips only; thrown/ranged weapons are fine too.
  return [...sheet.attacks].sort((a, b) => avg(b.damage) + b.toHit * 0.5 - (avg(a.damage) + a.toHit * 0.5))[0];
}
