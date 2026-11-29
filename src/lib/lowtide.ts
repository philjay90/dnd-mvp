import "server-only";
import { arrive, cleanItems, cleanLowTide, whereIs, type LowTideState, type Where } from "@/engine/lowtide";
import type { CharacterChoices } from "@/engine/character";
import type { Item } from "@/engine/adventure";
import { supabaseAdmin } from "./supabase/admin";

export interface HomeCharacter {
  id: string;
  owner_id: string;
  name: string;
  choices: CharacterChoices;
  scars: number;
  ashore: boolean;
  at_low_tide: boolean;
  boat_eta: string | null;
  pack: Item[];
  stash: Item[];
  lowTide: LowTideState;
  where: Where;
}

const COLS = "id, owner_id, name, choices, scars, ashore, at_low_tide, boat_eta, pack, stash, low_tide";

/**
 * Load one of the player's characters with its Low Tide fields. If the
 * fishing boats have arrived since they left, they're aboard now: this
 * settles that and says so (arrived = true, once).
 */
export async function loadHome(characterId: string, userId: string): Promise<{ ch: HomeCharacter; arrived: boolean } | null> {
  const admin = supabaseAdmin();
  if (!admin) return null;
  const { data } = await admin.from("characters").select(COLS).eq("id", characterId).maybeSingle();
  if (!data || data.owner_id !== userId) return null;
  let lt = cleanLowTide(data.low_tide);
  let arrived = false;
  if (!data.at_low_tide && data.boat_eta && whereIs(data) === "low_tide") {
    // Only the first caller to see the boat arrive starts the new visit.
    lt = arrive(lt);
    const { data: done } = await admin
      .from("characters")
      .update({ at_low_tide: true, boat_eta: null, low_tide: lt })
      .eq("id", characterId)
      .eq("boat_eta", data.boat_eta)
      .select("id");
    arrived = !!done?.length;
    data.at_low_tide = true;
    data.boat_eta = null;
  }
  return {
    ch: {
      ...(data as Omit<HomeCharacter, "pack" | "stash" | "lowTide" | "where">),
      pack: cleanItems(data.pack),
      stash: cleanItems(data.stash),
      lowTide: lt,
      where: whereIs(data),
    },
    arrived,
  };
}

/** True while the character is in an adventure that hasn't ended (tutorial included). */
export async function inAdventure(characterId: string): Promise<boolean> {
  const admin = supabaseAdmin();
  if (!admin) return false;
  const { data } = await admin
    .from("adventures")
    .select("id")
    .eq("status", "active")
    .contains("seats", [{ characterId }])
    .limit(1);
  return !!data?.length;
}
