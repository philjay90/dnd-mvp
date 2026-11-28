import "server-only";
import { buildCharacter, type CharacterChoices } from "@/engine/character";
import { getCompanion, type Personality } from "@/engine/companions";
import { newState, resolveTurn, type AdventureModule, type AdventureState, type Seat, type TurnLog } from "@/engine/adventure";
import { supabaseAdmin } from "./supabase/admin";
import { TUTORIAL_ID } from "@/engine/modules/tutorial";
import { ActionError, resolveAction, type ActionKind } from "@/engine/explore";

export const TURN_HOURS = 48;

/** What we store per seat: enough to rebuild the sheet exactly. */
export interface SeatRecord {
  id: string;
  choices: CharacterChoices;
  personality?: Personality;
  /** Player name for "waiting on ..." lines. */
  playerName?: string;
  /** The saved character this seat plays (players only), to record scars. */
  characterId?: string;
  /** Scars the character had when the adventure began. */
  scars?: number;
}

/** Each scar costs 1 max HP, up to 5 (confirmed by Phil 2026-11-28). */
export const MAX_SCAR_PENALTY = 5;

export interface AdventureRow {
  id: string;
  party_id: string;
  module_id: string;
  module: AdventureModule;
  seats: SeatRecord[];
  state: AdventureState;
  turn: number;
  /** Bumped on every write of `state`, so concurrent writes can't overwrite each other. */
  rev: number;
  deadline: string;
  status: "active" | "finished";
}

export function toSeats(records: SeatRecord[]): Seat[] {
  return records.map((r) => {
    const sheet = buildCharacter(r.choices);
    const penalty = Math.min(MAX_SCAR_PENALTY, r.scars ?? 0);
    return { id: r.id, sheet: { ...sheet, maxHp: Math.max(1, sheet.maxHp - penalty) }, personality: r.personality };
  });
}

export function deadlineFromNow(): string {
  return new Date(Date.now() + TURN_HOURS * 3600 * 1000).toISOString();
}

/** Seats of human players who are still conscious and therefore must vote. */
export function humanVoters(adv: AdventureRow): SeatRecord[] {
  return adv.seats.filter((s) => s.id.startsWith("u:") && (adv.state.hp[s.id] ?? 0) > 0);
}

export class SetupError extends Error {}

export async function startAdventure(args: {
  partyId: string;
  module: AdventureModule;
  members: { user_id: string; display_name: string; choices: CharacterChoices; character_id?: string; scars?: number }[];
  companionIds: string[];
}): Promise<string> {
  const admin = supabaseAdmin();
  if (!admin) throw new SetupError("The game server's secret key isn't set up yet.");
  const seats: SeatRecord[] = [
    ...args.members.map((m) => ({
      id: `u:${m.user_id}`,
      choices: m.choices,
      playerName: m.display_name,
      characterId: m.character_id,
      scars: m.scars ?? 0,
    })),
    ...args.companionIds.flatMap((cid) => {
      const c = getCompanion(cid);
      return c ? [{ id: `c:${c.id}`, choices: c.choices, personality: c.personality }] : [];
    }),
  ];
  const state = newState(args.module, toSeats(seats));
  const { data, error } = await admin
    .from("adventures")
    .insert({
      party_id: args.partyId,
      module_id: args.module.id,
      module: args.module,
      seats,
      state,
      turn: 1,
      deadline: deadlineFromNow(),
    })
    .select("id")
    .single();
  if (error) {
    if (error.code === "23505") throw new SetupError("This party already has an adventure running.");
    throw new Error(error.message);
  }
  return data.id;
}

/**
 * Resolve the current turn if everyone has voted or the deadline has passed.
 * Safe to call from many places at once: only one caller can advance a turn.
 */
export async function maybeResolve(adventureId: string): Promise<boolean> {
  // A Look/Talk action landing at the same moment makes the write miss; try again.
  for (let attempt = 0; attempt < 3; attempt++) {
    const r = await tryResolve(adventureId);
    if (r !== "retry") return r;
  }
  return false;
}

async function tryResolve(adventureId: string): Promise<boolean | "retry"> {
  const admin = supabaseAdmin();
  if (!admin) return false;
  const { data: adv } = await admin.from("adventures").select("*").eq("id", adventureId).single<AdventureRow>();
  if (!adv || adv.status !== "active") return false;

  const { data: voteRows } = await admin
    .from("votes")
    .select("user_id, choice_id, use_override")
    .eq("adventure_id", adv.id)
    .eq("turn", adv.turn);
  const votes = (voteRows ?? []).map((v) => ({ seatId: `u:${v.user_id}`, choiceId: v.choice_id, override: v.use_override }));

  const allIn = humanVoters(adv).every((s) => votes.some((v) => v.seatId === s.id));
  const overdue = new Date(adv.deadline).getTime() <= Date.now();
  if (!allIn && !overdue) return false;

  const { state, log } = resolveTurn({
    module: adv.module,
    state: adv.state,
    seats: toSeats(adv.seats),
    votes,
    seed: `${adv.id}:${adv.turn}`,
  });

  // Advance only if nobody else already did, and nothing else changed the
  // state since we read it (turn number and rev act as the lock).
  const { data: updated } = await admin
    .from("adventures")
    .update({
      state,
      rev: (adv.rev ?? 0) + 1,
      turn: state.turn,
      deadline: deadlineFromNow(),
      status: state.finished ? "finished" : "active",
      finished_at: state.finished ? new Date().toISOString() : null,
    })
    .eq("id", adv.id)
    .eq("turn", adv.turn)
    .eq("rev", adv.rev ?? 0)
    .select("id");
  if (!updated || updated.length === 0) {
    // Someone else resolved this turn (done), or an action changed the state (retry).
    const { data: now } = await admin.from("adventures").select("turn").eq("id", adv.id).single();
    return now?.turn === adv.turn ? "retry" : false;
  }
  await admin.from("adventure_turns").insert({ adventure_id: adv.id, turn: log.turn, log });

  // The tutorial is over: every ending puts the character ashore, with no scars.
  if (state.finished && adv.module_id === TUTORIAL_ID) {
    const ids = adv.seats.flatMap((s) => (s.characterId ? [s.characterId] : []));
    if (ids.length) await admin.from("characters").update({ ashore: true }).in("id", ids);
    return true;
  }
  // The adventure is over: everyone who was knocked out keeps a scar.
  if (state.finished) {
    for (const seat of adv.seats) {
      if (seat.characterId && state.knockouts?.includes(seat.id)) {
        const { data: ch } = await admin.from("characters").select("scars").eq("id", seat.characterId).maybeSingle();
        if (ch) await admin.from("characters").update({ scars: (ch.scars ?? 0) + 1 }).eq("id", seat.characterId);
      }
    }
  }
  return true;
}

export type { TurnLog };

/**
 * Take a Look, Talk or Kit action for a player. Returns the saved action's id,
 * or throws ActionError with a message for the player.
 */
export async function takeAction(args: { adventureId: string; userId: string; kind: ActionKind; id: string }): Promise<number> {
  const admin = supabaseAdmin();
  if (!admin) throw new SetupError("The game server's secret key isn't set up yet.");
  for (let attempt = 0; attempt < 3; attempt++) {
    const { data: adv } = await admin.from("adventures").select("*").eq("id", args.adventureId).single<AdventureRow>();
    if (!adv || adv.status !== "active") throw new ActionError("This adventure is over.");
    const seatId = `u:${args.userId}`;
    const { state, log } = resolveAction({
      module: adv.module,
      state: adv.state,
      seats: toSeats(adv.seats),
      seatId,
      kind: args.kind,
      id: args.id,
      seed: `${adv.id}:${adv.turn}:${seatId}:${args.kind}:${args.id}:${adv.state.spent?.[seatId] ?? 0}`,
    });
    const { data: updated } = await admin
      .from("adventures")
      .update({ state, rev: (adv.rev ?? 0) + 1 })
      .eq("id", adv.id)
      .eq("rev", adv.rev ?? 0)
      .select("id");
    if (!updated || updated.length === 0) continue;
    const { data: row, error } = await admin
      .from("adventure_actions")
      .insert({
        adventure_id: adv.id,
        module_id: adv.module_id,
        turn: log.turn,
        scene_id: log.sceneId,
        seat_id: seatId,
        kind: args.kind,
        action_id: args.id,
        success: log.success,
        log,
      })
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    return row.id as number;
  }
  throw new ActionError("Lots happening at once. Try that again.");
}
