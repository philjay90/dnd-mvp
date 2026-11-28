"use server";

import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getCompanion } from "@/engine/companions";

export interface PartyFormState {
  error?: string;
}

export async function createParty(_: PartyFormState, form: FormData): Promise<PartyFormState> {
  const { supabase } = await requireUser();
  const name = String(form.get("name") ?? "").trim();
  if (name.length < 2 || name.length > 40) return { error: "Party name must be 2-40 characters." };
  const { data, error } = await supabase.rpc("create_party", { party_name: name });
  if (error) return { error: "Couldn't create the party. Try again." };
  redirect(`/parties/${data}`);
}

export async function joinParty(_: PartyFormState, form: FormData): Promise<PartyFormState> {
  const { supabase } = await requireUser();
  const code = String(form.get("code") ?? "").trim().toUpperCase();
  if (!/^[A-Z0-9]{6}$/.test(code)) return { error: "Invite codes are 6 letters and numbers." };
  const { data, error } = await supabase.rpc("join_party", { code });
  if (error) return { error: error.message.includes("full") ? "That party is full (4 players max)." : "No party has that code." };
  redirect(`/parties/${data}`);
}

export async function chooseCharacterFrom(partyId: string, form: FormData) {
  const { supabase } = await requireUser();
  const characterId = String(form.get("character") ?? "");
  // Characters still at sea (tutorial not done) can't take a seat yet.
  const { data: ch } = await supabase.from("characters").select("ashore").eq("id", characterId).maybeSingle();
  if (characterId && ch?.ashore) await supabase.rpc("choose_party_character", { p: partyId, c: characterId });
  redirect(`/parties/${partyId}`);
}

export async function leaveParty(partyId: string) {
  const { supabase, user } = await requireUser();
  await supabase.from("party_members").delete().eq("party_id", partyId).eq("user_id", user.id);
  redirect("/");
}

/** Add every ticked companion. The database stops at 4 seats, so extras are ignored. */
export async function addCompanions(partyId: string, form: FormData) {
  const { supabase } = await requireUser();
  const ids = [...new Set(form.getAll("companion").map(String))].filter((id) => getCompanion(id)).slice(0, 4);
  for (const cid of ids) {
    const { error } = await supabase.rpc("add_companion", { p: partyId, cid });
    if (error) break; // party full or not a member: stop quietly
  }
  redirect(`/parties/${partyId}`);
}

export async function dismissCompanion(partyId: string, companionId: string) {
  const { supabase } = await requireUser();
  await supabase.from("party_companions").delete().eq("party_id", partyId).eq("companion_id", companionId);
  redirect(`/parties/${partyId}`);
}
