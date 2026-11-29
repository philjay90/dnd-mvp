"use server";

import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { inAdventure, loadHome } from "@/lib/lowtide";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { ActionError } from "@/engine/explore";
import { arrive, BEACON, BOAT_HOURS, lowTideAction, lowTideSeat, moveItems, PACK_SIZE, STASH_SIZE, type Room } from "@/engine/lowtide";

const here = (id: string, q = "") => `/characters/${id}/low-tide${q}`;
const sheet = (id: string, q = "") => `/characters/${id}${q}`;
const err = (m: string) => `e=${encodeURIComponent(m)}`;

async function mine(characterId: string) {
  const { user } = await requireUser();
  const r = await loadHome(characterId, user.id);
  if (!r) redirect("/");
  return r.ch;
}

/** A Look or Talk action aboard ("look:stern", "talk:how"). */
export async function lowTideAct(characterId: string, room: Room, tab: string, form: FormData) {
  const ch = await mine(characterId);
  if (ch.where !== "low_tide") redirect(sheet(characterId));
  const [kind, id] = String(form.get("action") ?? "").split(":");
  const back = (q: string) => here(characterId, `?room=${room}&tab=${tab}&${q}`);
  if ((kind !== "look" && kind !== "talk") || !id) redirect(back(""));
  let lt;
  try {
    lt = lowTideAction({
      lt: ch.lowTide,
      room,
      seat: lowTideSeat(ch.choices, ch.scars),
      kind,
      id,
      seed: `${ch.id}:${ch.lowTide.visit}:${room}:${kind}:${id}`,
    }).lt;
  } catch (e) {
    if (e instanceof ActionError) redirect(back(err(e.message)));
    throw e;
  }
  await supabaseAdmin()!.from("characters").update({ low_tide: lt }).eq("id", ch.id);
  redirect(back(`act=${lt.last!.n}`));
}

/** Move the ticked items across: pack ones ("p3") into the locker, locker ones ("s0") into the pack. */
export async function moveStash(characterId: string, form: FormData) {
  const ch = await mine(characterId);
  if (ch.where !== "low_tide") redirect(sheet(characterId));
  const ticked = form.getAll("item").map(String);
  const nums = (p: string) => ticked.filter((t) => t.startsWith(p)).map((t) => Number(t.slice(1)));
  // Take out first, then put in, each up to the room there is.
  const toLocker = moveItems(ch.pack, ch.stash, nums("p"), STASH_SIZE);
  const fromLocker = moveItems(ch.stash, toLocker.from, nums("s"), PACK_SIZE);
  const stash = [...fromLocker.from, ...toLocker.to.slice(ch.stash.length)];
  const pack = fromLocker.to;
  await supabaseAdmin()!.from("characters").update({ pack, stash }).eq("id", ch.id);
  const full = toLocker.full ? `The locker only holds ${STASH_SIZE} things.` : fromLocker.full ? `Your pack only holds ${PACK_SIZE} things.` : "";
  redirect(here(characterId, `?room=workshop&tab=stash${full ? `&${err(`${full} Some stayed where they were.`)}` : ""}`));
}

/** Rafa runs you over to Lam Rua. */
export async function leaveLowTide(characterId: string) {
  const ch = await mine(characterId);
  if (ch.where === "low_tide") {
    await supabaseAdmin()!.from("characters").update({ at_low_tide: false, boat_eta: null }).eq("id", ch.id);
  }
  redirect(sheet(characterId));
}

/** The slow way back: the fishing boats, arriving BOAT_HOURS later. */
export async function catchBoats(characterId: string) {
  const ch = await mine(characterId);
  if (ch.where !== "ashore") redirect(sheet(characterId));
  if (await inAdventure(ch.id)) redirect(sheet(characterId, `?${err("Finish the adventure first.")}`));
  const eta = new Date(Date.now() + BOAT_HOURS * 3600 * 1000).toISOString();
  await supabaseAdmin()!.from("characters").update({ boat_eta: eta }).eq("id", ch.id);
  redirect(sheet(characterId));
}

/** The beacon tag: the Low Tide's drone flies you back, now. */
export async function pressBeacon(characterId: string) {
  const ch = await mine(characterId);
  if (!ch.lowTide.flags.includes(BEACON)) redirect(sheet(characterId));
  if (ch.where !== "ashore" && ch.where !== "boat") redirect(sheet(characterId));
  if (await inAdventure(ch.id)) redirect(sheet(characterId, `?${err("The tag won't help mid-adventure. Finish it first.")}`));
  await supabaseAdmin()!.from("characters").update({ at_low_tide: true, boat_eta: null, low_tide: arrive(ch.lowTide) }).eq("id", ch.id);
  redirect(here(characterId, "?arrived=drone"));
}

/** Close a pop-up aboard. */
export async function closeLowTide(characterId: string, room: Room, tab: string) {
  redirect(here(characterId, `?room=${room}&tab=${tab}`));
}
