import "server-only";
import { portraitPrompt } from "@/engine/looks";
import type { CharacterChoices } from "@/engine/character";
import { artConfigured, paintPortrait } from "./art";
import { supabaseAdmin } from "./supabase/admin";

/**
 * Phil's rule: a new character always gets its first portrait; after that a
 * player may repaint ONE portrait (any of their characters) every 72 hours.
 * A failed painting doesn't count.
 */
export const REPAINT_COOLDOWN_HOURS = 72;
/** A "painting" status older than this counts as stuck. */
const STUCK_MS = 5 * 60 * 1000;
const HOUR_MS = 3600 * 1000;

type Row = { id: string; portrait_status: string | null; portrait_updated_at: string | null; last_repaint_at: string | null };

/** When this player may next repaint, or null if they may repaint now. */
export function nextRepaintAt(mine: Pick<Row, "last_repaint_at">[]): Date | null {
  const last = Math.max(0, ...mine.map((c) => (c.last_repaint_at ? new Date(c.last_repaint_at).getTime() : 0)));
  const next = last + REPAINT_COOLDOWN_HOURS * HOUR_MS;
  return next > Date.now() ? new Date(next) : null;
}

/**
 * Reserve one portrait painting, or explain why not. `firstPortrait` is true
 * when the character is being created (always allowed).
 * Each painting costs about $0.03 of Retro Diffusion credit.
 */
export async function claimPortrait(
  characterId: string,
  ownerId: string,
  firstPortrait = false,
): Promise<{ ok: true } | { ok: false; reason: string }> {
  const admin = supabaseAdmin();
  if (!admin || !artConfigured()) return { ok: false, reason: "Portraits aren't set up yet." };
  const { data: mine } = await admin
    .from("characters")
    .select("id, portrait_status, portrait_updated_at, last_repaint_at")
    .eq("owner_id", ownerId)
    .returns<Row[]>();
  const ch = mine?.find((c) => c.id === characterId);
  if (!ch) return { ok: false, reason: "That isn't your character." };
  if (ch.portrait_status === "painting" && Date.now() - new Date(ch.portrait_updated_at ?? 0).getTime() < STUCK_MS) {
    return { ok: false, reason: "A portrait is already being painted." };
  }
  const now = new Date().toISOString();
  // A character whose first portrait failed may try again without using the repaint.
  const isFirst = firstPortrait || !ch.portrait_updated_at || (ch.portrait_status === "failed" && !ch.last_repaint_at);
  if (!isFirst) {
    const next = nextRepaintAt(mine ?? []);
    if (next) {
      const hours = Math.ceil((next.getTime() - Date.now()) / HOUR_MS);
      return { ok: false, reason: `You can repaint one portrait every ${REPAINT_COOLDOWN_HOURS} hours. Try again in ${hours} hour${hours === 1 ? "" : "s"}.` };
    }
  }
  await admin
    .from("characters")
    .update({ portrait_status: "painting", portrait_updated_at: now, ...(isFirst ? {} : { last_repaint_at: now }) })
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
    // A failed painting doesn't use up the repaint.
    await admin
      .from("characters")
      .update({ portrait_status: "failed", portrait_updated_at: new Date().toISOString(), last_repaint_at: null })
      .eq("id", characterId);
  }
}
