"use server";

import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { maybeResolve, SetupError, startAdventure } from "@/lib/game";
import { getModule } from "@/engine/modules/drowned-bell";
import type { CharacterChoices } from "@/engine/character";

export async function beginAdventure(partyId: string, moduleId: string) {
  const { supabase } = await requireUser();
  const module = getModule(moduleId);
  if (!module) redirect(`/parties/${partyId}`);

  // Read the party as the signed-in player: this proves they are a member.
  const { data: members } = await supabase
    .from("party_members")
    .select("user_id, profiles(display_name), characters(choices)")
    .eq("party_id", partyId);
  if (!members || members.length === 0) redirect("/");
  const { data: comps } = await supabase.from("party_companions").select("companion_id").eq("party_id", partyId);

  const one = <T,>(v: T | T[] | null): T | null => (Array.isArray(v) ? (v[0] ?? null) : v);
  const ready = members.every((m) => one(m.characters));
  if (!ready) redirect(`/parties/${partyId}?e=characters`);

  let id: string;
  try {
    id = await startAdventure({
      partyId,
      module,
      members: members.map((m) => ({
        user_id: m.user_id,
        display_name: (one(m.profiles) as { display_name: string } | null)?.display_name ?? "?",
        choices: (one(m.characters) as { choices: CharacterChoices }).choices,
      })),
      companionIds: (comps ?? []).map((c) => c.companion_id),
    });
  } catch (e) {
    if (e instanceof SetupError) redirect(`/parties/${partyId}?e=${encodeURIComponent(e.message)}`);
    throw e;
  }
  redirect(`/adventures/${id}`);
}

export async function castVote(adventureId: string, form: FormData) {
  const { supabase } = await requireUser();
  const choiceId = String(form.get("choice") ?? "");
  const override = form.get("override") === "on";
  await supabase.rpc("cast_vote", { a: adventureId, choice: choiceId, override });
  await maybeResolve(adventureId);
  redirect(`/adventures/${adventureId}`);
}
