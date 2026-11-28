"use server";

import { after } from "next/server";
import { redirect } from "next/navigation";
import { buildCharacter, InvalidCharacter, type CharacterChoices } from "@/engine/character";
import { cleanLook, LOOK_CATEGORIES } from "@/engine/looks";
import { ABILITIES } from "@/engine/srd/core";
import { requireUser } from "@/lib/auth";
import { claimPortrait, runPortrait } from "@/lib/portraits";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { startTutorial } from "@/lib/tutorial";

export async function createCharacter(choices: CharacterChoices): Promise<{ error: string }> {
  const { supabase, user } = await requireUser();
  // Never trust the browser: rebuild and validate on the server.
  const clean: CharacterChoices = {
    name: String(choices.name ?? "").trim(),
    speciesId: String(choices.speciesId ?? ""),
    variantId: choices.variantId ? String(choices.variantId) : undefined,
    classId: String(choices.classId ?? ""),
    backgroundId: String(choices.backgroundId ?? ""),
  };
  // Point-buy scores: keep only the six numbers; buildCharacter checks they're legal.
  if (choices.base) {
    clean.base = Object.fromEntries(ABILITIES.map((ab) => [ab, Number(choices.base![ab])])) as CharacterChoices["base"];
  }
  clean.look = cleanLook(choices.look, clean);
  let sheet;
  try {
    sheet = buildCharacter(clean);
  } catch (e) {
    if (e instanceof InvalidCharacter) return { error: e.message };
    throw e;
  }
  const { data, error } = await supabase
    .from("characters")
    .insert({ owner_id: user.id, name: sheet.name, choices: clean })
    .select("id")
    .single();
  if (error) return { error: "Couldn't save your character. Try again." };
  if ((await claimPortrait(data.id, user.id, true)).ok) after(() => runPortrait(data.id, clean));
  // Every new character starts on the Low Tide and has to reach shore first.
  const advId = await beginShore(data.id, user.id, sheet.name, clean).catch((e) => {
    console.error("tutorial start failed", e);
    return null;
  });
  redirect(advId ? `/adventures/${advId}` : `/characters/${data.id}`);
}

async function beginShore(characterId: string, userId: string, name: string, choices: CharacterChoices): Promise<string> {
  const admin = supabaseAdmin();
  const { data: profile } = admin ? await admin.from("profiles").select("display_name").eq("id", userId).maybeSingle() : { data: null };
  return startTutorial({ userId, displayName: profile?.display_name ?? "You", characterId, characterName: name, choices });
}

/** The character sheet's "Head for shore" button (or continue a tutorial in progress). */
export async function goAshore(characterId: string) {
  const { supabase, user } = await requireUser();
  const { data: ch } = await supabase.from("characters").select("id, owner_id, name, choices, ashore").eq("id", characterId).maybeSingle();
  if (!ch || ch.owner_id !== user.id || ch.ashore) redirect(`/characters/${characterId}`);
  const advId = await beginShore(ch.id, user.id, ch.name, ch.choices as CharacterChoices);
  redirect(`/adventures/${advId}`);
}

/** Change a character's look and repaint the portrait (once per character every 72 hours). */
export async function repaintPortrait(characterId: string, form: FormData) {
  const { supabase, user } = await requireUser();
  const { data: ch } = await supabase.from("characters").select("id, owner_id, choices").eq("id", characterId).maybeSingle();
  if (!ch || ch.owner_id !== user.id) redirect("/");
  const choices = ch.choices as CharacterChoices;
  const raw: Record<string, unknown> = { build: Number(form.get("build")), age: Number(form.get("age")) };
  for (const cat of LOOK_CATEGORIES) raw[cat.id] = form.get(cat.id);
  const next: CharacterChoices = { ...choices, look: cleanLook(raw, choices) };
  const claim = await claimPortrait(characterId, user.id);
  if (!claim.ok) redirect(`/characters/${characterId}?e=${encodeURIComponent(claim.reason)}`);
  await supabaseAdmin()!.from("characters").update({ choices: next }).eq("id", characterId);
  after(() => runPortrait(characterId, next));
  redirect(`/characters/${characterId}`);
}

export async function deleteCharacter(id: string) {
  const { supabase } = await requireUser();
  await supabase.from("characters").delete().eq("id", id);
  redirect("/");
}
