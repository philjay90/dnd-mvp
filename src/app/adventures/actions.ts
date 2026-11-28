"use server";

import { after } from "next/server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getCompanion } from "@/engine/companions";
import { validateModule, type AdventureModule } from "@/engine/adventure";
import { runGeneration } from "@/lib/generate";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { requireUser } from "@/lib/auth";
import { maybeResolve, SetupError, startAdventure, takeAction } from "@/lib/game";
import { ActionError, type ActionKind } from "@/engine/explore";
import { getModule } from "@/engine/modules/dead-signal";
import { buildCharacter, type CharacterChoices } from "@/engine/character";

export async function beginAdventure(partyId: string, moduleId: string) {
  const module = getModule(moduleId);
  if (!module) redirect(`/parties/${partyId}`);
  await beginWith(partyId, module);
}

/** The party page's adventure picker: "draft:<id>" or "module:<id>". */
export async function beginChosen(partyId: string, form: FormData) {
  const [kind, id] = String(form.get("adventure") ?? "").split(":");
  if (kind === "draft" && id) return beginDraft(partyId, id);
  if (kind === "module" && id) return beginAdventure(partyId, id);
  redirect(`/parties/${partyId}`);
}

async function beginWith(partyId: string, module: AdventureModule, onStarted?: () => Promise<void>) {
  const { supabase } = await requireUser();
  // Read the party as the signed-in player: this proves they are a member.
  const { data: members } = await supabase
    .from("party_members")
    .select("user_id, character_id, profiles(display_name), characters(choices, scars, ashore)")
    .eq("party_id", partyId);
  if (!members || members.length === 0) redirect("/");
  const { data: comps } = await supabase.from("party_companions").select("companion_id").eq("party_id", partyId);

  const one = <T,>(v: T | T[] | null): T | null => (Array.isArray(v) ? (v[0] ?? null) : v);
  if (!members.every((m) => one(m.characters))) redirect(`/parties/${partyId}?e=characters`);
  if (!members.every((m) => (one(m.characters) as { ashore?: boolean }).ashore)) {
    redirect(`/parties/${partyId}?e=${encodeURIComponent("Everyone's character has to reach shore first.")}`);
  }

  let id: string;
  try {
    id = await startAdventure({
      partyId,
      module,
      members: members.map((m) => ({
        user_id: m.user_id,
        display_name: (one(m.profiles) as { display_name: string } | null)?.display_name ?? "?",
        choices: (one(m.characters) as { choices: CharacterChoices }).choices,
        character_id: m.character_id as string,
        scars: (one(m.characters) as { scars?: number }).scars ?? 0,
      })),
      companionIds: (comps ?? []).map((c) => c.companion_id),
    });
  } catch (e) {
    if (e instanceof SetupError) redirect(`/parties/${partyId}?e=${encodeURIComponent(e.message)}`);
    throw e;
  }
  await onStarted?.();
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

/** A Look, Talk or Kit action ("look:radio", "talk:base", "use:stim"). */
export async function act(adventureId: string, tab: string, form: FormData) {
  const { user } = await requireUser();
  const [kind, id] = String(form.get("action") ?? "").split(":");
  if (!["look", "talk", "use"].includes(kind) || !id) redirect(`/adventures/${adventureId}?tab=${tab}`);
  let actionId: number;
  try {
    actionId = await takeAction({ adventureId, userId: user.id, kind: kind as ActionKind, id });
  } catch (e) {
    if (e instanceof ActionError || e instanceof SetupError) {
      redirect(`/adventures/${adventureId}?tab=${tab}&e=${encodeURIComponent(e.message)}`);
    }
    throw e;
  }
  redirect(`/adventures/${adventureId}?tab=${tab}&act=${actionId}`);
}

/** Close an action's result pop-up. */
export async function closeAct(adventureId: string, tab: string) {
  redirect(`/adventures/${adventureId}?tab=${tab}`);
}

const DAILY_LIMIT = 3;
const STALE_MS = 10 * 60 * 1000;

/** Ask Claude to write a new adventure for this party (runs in the background). */
export async function requestAdventure(partyId: string, form: FormData) {
  const { supabase, user } = await requireUser();
  const premise = String(form.get("premise") ?? "").trim().slice(0, 400) || null;

  // Membership check + gather the party's classes, as the signed-in player.
  const { data: members } = await supabase
    .from("party_members")
    .select("characters(choices)")
    .eq("party_id", partyId);
  if (!members || members.length === 0) redirect("/");
  const { data: comps } = await supabase.from("party_companions").select("companion_id").eq("party_id", partyId);
  const one = <T,>(v: T | T[] | null): T | null => (Array.isArray(v) ? (v[0] ?? null) : v);
  const classes = new Set<string>();
  const party: string[] = [];
  const describe = (ch: CharacterChoices) => {
    const s = buildCharacter(ch);
    classes.add(s.classId);
    party.push(`${s.name}, ${s.species.variant ? s.species.variant + " " : ""}${s.species.name} ${s.className}, former ${s.background}`);
  };
  for (const m of members) {
    const ch = one(m.characters) as { choices: CharacterChoices } | null;
    if (ch) describe(ch.choices);
  }
  for (const c of comps ?? []) {
    const comp = getCompanion(c.companion_id);
    if (comp) describe(comp.choices);
  }

  const admin = supabaseAdmin();
  if (!admin || !process.env.ANTHROPIC_API_KEY) {
    redirect(`/parties/${partyId}?e=${encodeURIComponent("AI adventures aren't switched on yet (missing API key).")}`);
  }
  const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  const { data: recent } = await admin
    .from("adventure_drafts")
    .select("status, updated_at")
    .eq("party_id", partyId)
    .gte("created_at", since);
  const busy = (recent ?? []).some(
    (d) => ["queued", "writing", "painting"].includes(d.status) && Date.now() - new Date(d.updated_at).getTime() < STALE_MS,
  );
  if (busy) redirect(`/parties/${partyId}`);
  if ((recent ?? []).length >= DAILY_LIMIT) {
    redirect(`/parties/${partyId}?e=${encodeURIComponent(`Limit reached: ${DAILY_LIMIT} new adventures per party per day.`)}`);
  }

  const { data: draft, error } = await admin
    .from("adventure_drafts")
    .insert({ party_id: partyId, requested_by: user.id, premise })
    .select("id")
    .single();
  if (error) throw new Error(error.message);
  const cls = [...classes];
  after(() => runGeneration(draft.id, cls.length ? cls : ["fighter", "rogue", "cleric", "wizard"], premise, party));
  redirect(`/parties/${partyId}`);
}

/** Start a ready AI adventure. */
export async function beginDraft(partyId: string, draftId: string) {
  const { supabase } = await requireUser();
  const { data: draft } = await supabase
    .from("adventure_drafts")
    .select("id, status, module")
    .eq("id", draftId)
    .eq("party_id", partyId)
    .maybeSingle();
  if (!draft || draft.status !== "ready" || !draft.module) redirect(`/parties/${partyId}`);
  const module = draft.module as AdventureModule;
  if (validateModule(module).length) redirect(`/parties/${partyId}?e=${encodeURIComponent("That adventure is broken. Ask for a new one.")}`);
  await beginWith(partyId, module, async () => {
    await supabaseAdmin()!.from("adventure_drafts").update({ status: "used" }).eq("id", draftId);
  });
}

/** Remember (per device) that this player has read a turn's result. */
export async function markSeen(adventureId: string, turn: number) {
  await requireUser();
  const jar = await cookies();
  jar.set(`seen-${adventureId}`, String(turn), { path: "/", maxAge: 60 * 60 * 24 * 90, sameSite: "lax", httpOnly: true });
  redirect(`/adventures/${adventureId}`);
}
