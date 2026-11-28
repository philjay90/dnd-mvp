import "server-only";
import { portraitPrompt } from "@/engine/looks";
import type { CharacterChoices } from "@/engine/character";
import { artConfigured, paintPortrait } from "./art";
import { supabaseAdmin } from "./supabase/admin";

/** One portrait per character every 3 days (a failed painting doesn't count). */
export const PORTRAIT_COOLDOWN_DAYS = 3;
/** Guard against someone making lots of characters: at most this many paintings per player per day. */
export const PORTRAITS_PER_PLAYER_PER_DAY = 5;
/** A "painting" status older than this counts as stuck. */
const STUCK_MS = 5 * 60 * 1000;

const today = () => new Date().toISOString().slice(0, 10);
const DAY_MS = 24 * 3600 * 1000;

/** When this character may next be painted, or null if it may be painted now. */
export function nextPortraitAt(ch: { portrait_status: string | null; portrait_updated_at: string | null }): Date | null {
  if (!ch.portrait_updated_at || ch.portrait_status === "failed") return null;
  const next = new Date(new Date(ch.portrait_updated_at).getTime() + PORTRAIT_COOLDOWN_DAYS * DAY_MS);
  return next.getTime() > Date.now() ? next : null;
}

/**
 * Reserve one portrait painting for this character, or explain why not.
 * Each painting costs about $0.03 of Retro Diffusion credit.
 */
export async function claimPortrait(characterId: string, ownerId: string): Promise<{ ok: true } | { ok: false; reason: string }> {
  const admin = supabaseAdmin();
  if (!admin || !artConfigured()) return { ok: false, reason: "Portraits aren't set up yet." };
  const { data: mine } = await admin
    .from("characters")
    .select("id, portrait_status, portrait_updated_at, portraits_day, portraits_today")
    .eq("owner_id", ownerId);
  const ch = mine?.find((c) => c.id === characterId);
  if (!ch) return { ok: false, reason: "That isn't your character." };
  if (ch.portrait_status === "painting" && Date.now() - new Date(ch.portrait_updated_at ?? 0).getTime() < STUCK_MS) {
    return { ok: false, reason: "A portrait is already being painted." };
  }
  const next = nextPortraitAt(ch);
  if (next) {
    const days = Math.ceil((next.getTime() - Date.now()) / DAY_MS);
    return { ok: false, reason: `A character can get a new portrait once every ${PORTRAIT_COOLDOWN_DAYS} days. Try again in ${days} day${days === 1 ? "" : "s"}.` };
  }
  const d = today();
  const usedHere = ch.portraits_day === d ? ch.portraits_today : 0;
  const usedAll = (mine ?? []).reduce((n, c) => n + (c.portraits_day === d ? c.portraits_today : 0), 0);
  if (usedAll >= PORTRAITS_PER_PLAYER_PER_DAY) {
    return { ok: false, reason: `That's ${PORTRAITS_PER_PLAYER_PER_DAY} portraits for you today. Try again tomorrow.` };
  }
  await admin
    .from("characters")
    .update({
      portrait_status: "painting",
      portrait_updated_at: new Date().toISOString(),
      portraits_day: d,
      portraits_today: usedHere + 1,
    })
    .eq("id", characterId);
  return { ok: true };
}

/** Background job: paint and save. Never throws; failures land on the character. */
export async function runPortrait(characterId: string, choices: CharacterChoices): Promise<void> {
  const admin = supabaseAdmin()!;
  try {
    const url = await paintPortrait(`portraits/${characterId}-${Date.now()}.png`, portraitPrompt(choices));
    await admin
      .from("characters")
      .update({ portrait_url: url, portrait_status: "ready", portrait_updated_at: new Date().toISOString() })
      .eq("id", characterId);
  } catch (e) {
    console.error("portrait failed", characterId, e);
    await admin
      .from("characters")
      .update({ portrait_status: "failed", portrait_updated_at: new Date().toISOString() })
      .eq("id", characterId);
  }
}
