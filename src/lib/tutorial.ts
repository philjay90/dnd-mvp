import "server-only";
import { randomBytes } from "node:crypto";
import type { CharacterChoices } from "@/engine/character";
import { TUTORIAL, TUTORIAL_ID } from "@/engine/modules/tutorial";
import { startAdventure } from "./game";
import { supabaseAdmin } from "./supabase/admin";

/** The character's tutorial in progress, if any. */
export async function activeTutorial(characterId: string): Promise<string | null> {
  const admin = supabaseAdmin();
  if (!admin) return null;
  const { data } = await admin
    .from("adventures")
    .select("id")
    .eq("module_id", TUTORIAL_ID)
    .eq("status", "active")
    .contains("seats", [{ characterId }])
    .limit(1)
    .maybeSingle();
  return data?.id ?? null;
}

/**
 * Start "Last Boat to Shore" for a new character: a hidden one-person party
 * with one ordinary adventure in it, so votes, dice and fights all work as usual.
 * Returns the adventure id (an existing one if the tutorial is already running).
 */
export async function startTutorial(args: {
  userId: string;
  displayName: string;
  characterId: string;
  characterName: string;
  choices: CharacterChoices;
}): Promise<string> {
  const running = await activeTutorial(args.characterId);
  if (running) return running;
  const admin = supabaseAdmin();
  if (!admin) throw new Error("The game server's secret key isn't set up yet.");
  const { data: party, error } = await admin
    .from("parties")
    .insert({
      name: `Shore: ${args.characterName}`.slice(0, 40),
      invite_code: `solo-${randomBytes(9).toString("hex")}`,
      created_by: args.userId,
      solo: true,
    })
    .select("id")
    .single();
  if (error) throw new Error(error.message);
  await admin.from("party_members").insert({ party_id: party.id, user_id: args.userId, character_id: args.characterId });
  return startAdventure({
    partyId: party.id,
    module: TUTORIAL,
    members: [{ user_id: args.userId, display_name: args.displayName, choices: args.choices, character_id: args.characterId, scars: 0 }],
    companionIds: [],
  });
}
