"use server";

import { redirect } from "next/navigation";
import { buildCharacter, InvalidCharacter, type CharacterChoices } from "@/engine/character";
import { requireUser } from "@/lib/auth";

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
  redirect(`/characters/${data.id}`);
}

export async function deleteCharacter(id: string) {
  const { supabase } = await requireUser();
  await supabase.from("characters").delete().eq("id", id);
  redirect("/");
}
