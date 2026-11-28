import "server-only";
import { portraitPrompt } from "@/engine/looks";
import type { CharacterChoices } from "@/engine/character";
import { artConfigured, paintPortrait } from "./art";
import { supabaseAdmin } from "./supabase/admin";

/** Repaints allowed per character per day, and per player per day (all characters). */
export const PORTRAITS_PER_CHARACTER_PER_DAY = 3;
export const PORTRAITS_PER_PLAYER_PER_DAY = 10;
/** A "painting" status older than this counts as stuck. */
const STUCK_MS = 5 * 60 * 1000;

const today = () => new Date().toISOString().slice(0, 10);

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
  const d = today();
  const usedHere = ch.portraits_day === d ? ch.portraits_today : 0;
  const usedAll = (mine ?? []).reduce((n, c) => n + (c.portraits_day === d ? c.portraits_today : 0), 0);
  if (usedHere >= PORTRAITS_PER_CHARACTER_PER_DAY) {
    return { ok: false, reason: `That's ${PORTRAITS_PER_CHARACTER_PER_DAY} portraits for this character today. Try again tomorrow.` };
  }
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
