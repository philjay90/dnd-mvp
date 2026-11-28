import "server-only";
import { buildCharacter, type CharacterChoices } from "@/engine/character";
import { getCompanion, type Personality } from "@/engine/companions";
import { newState, resolveTurn, type AdventureModule, type AdventureState, type Seat, type TurnLog } from "@/engine/adventure";
import { supabaseAdmin } from "./supabase/admin";
import { TUTORIAL_ID } from "@/engine/modules/tutorial";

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

  // Advance only if nobody else already did (the turn number acts as a lock).
  const { data: updated } = await admin
    .from("adventures")
    .update({
      state,
      turn: state.turn,
      deadline: deadlineFromNow(),
      status: state.finished ? "finished" : "active",
      finished_at: state.finished ? new Date().toISOString() : null,
    })
    .eq("id", adv.id)
    .eq("turn", adv.turn)
    .select("id");
  if (!updated || updated.length === 0) return false;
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
