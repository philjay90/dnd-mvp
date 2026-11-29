/**
 * The Low Tide as a home base, and the things that last between adventures.
 *
 * - Where a character is: at the Low Tide, on the fishing boats heading back
 *   (12 real hours), or ashore. Leaving the Low Tide is free. Coming back is
 *   the boats, or the beacon tag (instant) for players who earned it.
 * - The pack (6 items) goes on every adventure and fills the Kit tab. The
 *   stash (30 items) stays in Rafa's workshop and is only reachable aboard.
 * - The Low Tide visit: Talk and Look with Bao and Rafa between adventures,
 *   using the same rules as adventures, with progress saved on the character.
 *   "The Gulls", a hidden quest that ends with the beacon, lives here.
 *
 * Nothing on screen calls the Low Tide a home base or the gulls a quest
 * (Phil, 2026-11-29): players find out by asking.
 */
import { buildCharacter, type CharacterChoices } from "./character";
import type { AdventureModule, AdventureState, Item, JournalEntry, Seat } from "./adventure";
import { resolveAction, type ActionLog } from "./explore";

export const PACK_SIZE = 6;
export const STASH_SIZE = 30;
export const BOAT_HOURS = 12;
/** The quest's reward: a character-level flag. */
export const BEACON = "beacon";

// ---------------------------------------------------------------- where ---

export interface WhereFields {
  ashore: boolean;
  at_low_tide: boolean;
  boat_eta: string | null;
}

/** tutorial: never reached shore yet. boat: on the fishing boats back. */
export type Where = "tutorial" | "low_tide" | "boat" | "ashore";

export function whereIs(c: WhereFields, now = Date.now()): Where {
  if (!c.ashore) return "tutorial";
  if (c.at_low_tide) return "low_tide";
  if (c.boat_eta) return new Date(c.boat_eta).getTime() <= now ? "low_tide" : "boat";
  return "ashore";
}

// ----------------------------------------------------------- pack, kit ---

/** Pack items get a fresh id inside an adventure, so they can't clash with the adventure's own items or flags. */
export function packId(n: number, item: Item): string {
  return `pk${n}_${item.id}`;
}

export function unpackId(id: string): string {
  return id.replace(/^pk\d+_/, "");
}

/** Only things you can use come home in the pack. Story items (keycards, maps) stay with their adventure. */
export function keepsInPack(item: Item): boolean {
  return !!item.use;
}

export function cleanItem(raw: unknown): Item | null {
  const r = raw as Partial<Item> | null;
  if (!r || typeof r.id !== "string" || typeof r.name !== "string") return null;
  const use = r.use && (r.use.heal || r.use.edge) ? { ...(r.use.heal ? { heal: Number(r.use.heal) } : {}), ...(r.use.edge ? { edge: String(r.use.edge) } : {}) } : undefined;
  return { id: r.id.slice(0, 60), name: r.name.slice(0, 60), text: String(r.text ?? "").slice(0, 200), ...(use ? { use } : {}) };
}

export function cleanItems(raw: unknown): Item[] {
  return Array.isArray(raw) ? raw.flatMap((x) => cleanItem(x) ?? []) : [];
}

/**
 * Put every player's pack into the adventure: their items join the module's
 * item list (under fresh ids) and the party Kit, each marked with its owner.
 */
export function packIntoAdventure(
  module: AdventureModule,
  state: AdventureState,
  packs: { seatId: string; items: Item[] }[],
): { module: AdventureModule; state: AdventureState } {
  const items = [...(module.items ?? [])];
  const kit = [...(state.kit ?? [])];
  const owners = [...(state.kitOwners ?? kit.map(() => ""))];
  let n = 0;
  for (const p of packs) {
    for (const it of p.items) {
      const id = packId(n++, it);
      items.push({ ...it, id });
      kit.push(id);
      owners.push(p.seatId);
    }
  }
  return { module: { ...module, items }, state: { ...state, kit, kitOwners: owners } };
}

/** What each player takes home from the Kit when the adventure ends. */
export function kitToPacks(module: AdventureModule, state: AdventureState): Record<string, Item[]> {
  const out: Record<string, Item[]> = {};
  (state.kit ?? []).forEach((id, k) => {
    const owner = state.kitOwners?.[k];
    const item = module.items?.find((i) => i.id === id);
    if (!owner || !item || !keepsInPack(item)) return;
    (out[owner] ??= []).push({ ...item, id: unpackId(item.id) });
  });
  return out;
}

/** Add items to a pack, up to PACK_SIZE. What doesn't fit is lost. */
export function fillPack(current: Item[], incoming: Item[]): { pack: Item[]; lost: Item[] } {
  const room = Math.max(0, PACK_SIZE - current.length);
  return { pack: [...current, ...incoming.slice(0, room)], lost: incoming.slice(room) };
}

// -------------------------------------------------------- stash moves ---

/** Move the ticked items (by position) between pack and stash. */
export function moveItems(
  from: Item[],
  to: Item[],
  picked: number[],
  toLimit: number,
): { from: Item[]; to: Item[]; moved: number; full: boolean } {
  const want = [...new Set(picked)].filter((i) => Number.isInteger(i) && i >= 0 && i < from.length).sort((a, b) => a - b);
  const room = Math.max(0, toLimit - to.length);
  const take = want.slice(0, room);
  return {
    from: from.filter((_, i) => !take.includes(i)),
    to: [...to, ...take.map((i) => from[i])],
    moved: take.length,
    full: take.length < want.length,
  };
}

// --------------------------------------------------------- the visit ---

/** What the Low Tide remembers about a character between visits. */
export interface LowTideState {
  flags: string[];
  solved: string[];
  /** Failed this visit (you can try again next time you're back). */
  tried: Record<string, string[]>;
  edges: string[];
  journal: JournalEntry[];
  /** Counts arrivals, so each visit rolls fresh dice. */
  visit: number;
  /** The last action's result, shown once as a pop-up. */
  last?: { n: number; log: ActionLog };
}

export function cleanLowTide(raw: unknown): LowTideState {
  const r = (raw ?? {}) as Partial<LowTideState>;
  return {
    flags: Array.isArray(r.flags) ? r.flags : [],
    solved: Array.isArray(r.solved) ? r.solved : [],
    tried: r.tried && typeof r.tried === "object" ? r.tried : {},
    edges: Array.isArray(r.edges) ? r.edges : [],
    journal: Array.isArray(r.journal) ? r.journal : [],
    visit: Number(r.visit) || 0,
    last: r.last,
  };
}

/** A new visit starts: anything failed last time can be tried again. */
export function arrive(lt: LowTideState): LowTideState {
  return { ...lt, tried: {}, visit: lt.visit + 1, last: undefined };
}

export type Room = "bar" | "workshop";

export const SEAT_ID = "u:me";

export function lowTideSeat(choices: CharacterChoices, scars = 0): Seat {
  const sheet = buildCharacter(choices);
  return { id: SEAT_ID, sheet: { ...sheet, maxHp: Math.max(1, sheet.maxHp - Math.min(5, scars)) } };
}

/** The visit as an adventure state, so the usual Look/Talk rules work unchanged. */
export function visitState(lt: LowTideState, room: Room, seat: Seat): AdventureState {
  return {
    sceneId: room,
    turn: lt.visit,
    hp: { [seat.id]: seat.sheet.maxHp },
    gold: 0,
    flags: lt.flags,
    overridesUsed: [],
    finished: false,
    edges: lt.edges,
    tried: lt.tried,
    solved: lt.solved,
    journal: lt.journal,
  };
}

/** Take a Look or Talk action aboard. Throws ActionError for the player. */
export function lowTideAction(args: {
  lt: LowTideState;
  room: Room;
  seat: Seat;
  kind: "look" | "talk";
  id: string;
  seed: string;
}): { lt: LowTideState; log: ActionLog } {
  const { state, log } = resolveAction({
    module: LOW_TIDE,
    state: visitState(args.lt, args.room, args.seat),
    seats: [args.seat],
    seatId: args.seat.id,
    kind: args.kind,
    id: args.id,
    seed: args.seed,
  });
  return {
    lt: {
      ...args.lt,
      flags: state.flags,
      solved: state.solved ?? [],
      tried: state.tried ?? {},
      edges: state.edges ?? [],
      journal: state.journal ?? [],
      last: { n: (args.lt.last?.n ?? 0) + 1, log },
    },
    log,
  };
}

// ---------------------------------------------------------- the words ---

export const ARRIVAL_TEXT = {
  drone:
    "You press the little white tag. For a long minute, nothing. Then a white shape drops out of the clouds, unfolds its wings and settles beside you, humming. It lifts you gently, carries you low over the paddies and the bay, and sets you down on the Low Tide's deck.\n\nAuntie Bao doesn't look up from her pot. \"You'll want soup.\"",
  boat:
    "The fishing boats drop you at the Low Tide's ladder with the morning catch. Auntie Bao is already ladling soup. \"Took your time.\"",
} as const;

/**
 * The Low Tide between adventures: two rooms, with Bao in the bar and Rafa in
 * the workshop. Not a playable adventure (no choices); only its Look and Talk
 * are used, through lowTideAction.
 *
 * "The Gulls": how she's been -> offer to deal with the gulls -> clean out the
 * stern bay (finds the drone) -> ask Rafa what it is -> ask Bao about it
 * (Insight) -> ask her for a tag (Persuasion; a properly scrubbed bay gives
 * advantage) -> the beacon. Failed rolls can be tried again next visit.
 *
 * Lore here (the rescue drone, the tags in a tin) was OK'd by Phil on
 * 2026-11-29 and is worded lightly so the world-building can reshape it.
 */
export const LOW_TIDE: AdventureModule = {
  id: "low-tide",
  title: "The Low Tide",
  blurb: "",
  maxTurns: 1,
  actionsPerScene: 99,
  start: "bar",
  scenes: [
    {
      id: "bar",
      title: "The Low Tide",
      art: "/art/bar.png",
      text:
        "The hull rocks gently on the swell. Auntie Bao stirs her pot behind the counter while the valve radio hums an old song. Something thumps and squawks somewhere above the ceiling. The hatch down to Rafa's workshop stands open.",
      choices: [],
      talk: {
        npc: "Auntie Bao",
        topics: [
          { id: "how", label: "Ask how she's been",
            success: { text: "\"Same as ever. Noodles, rain, customers who don't pay.\" Something thumps on the ceiling and she glares at it. \"And the gulls have moved into the old stern bay again. Dancing on my head all night. I'm too old to climb back there.\"", setFlag: "gulls_heard" } },
          { id: "pot", label: "Ask what's in the pot today",
            success: { text: "\"Fish, rice noodles, and whatever Rafa didn't eat.\" A bowl lands in front of you before you can say no. It's very good." } },
          { id: "gulls", label: "Offer to deal with the gulls", requiresFlag: "gulls_heard",
            success: { text: "She looks at you as if you'd offered to wash her feet. \"Really?\" A bucket and a long scraper appear from under the counter. \"Scrub it, mind. Don't just shoo them. They come back if they can smell it.\" She points her ladle at a narrow hatch behind the radio.", journal: { kind: "clue", text: "Auntie Bao wants the old stern bay cleaned out. The hatch is behind the radio." }, setFlag: "gulls_job" } },
          { id: "drone", label: "Ask about the drone in the stern bay", requiresFlag: "drone_known",
            check: { kind: "insight", dc: 12 },
            success: { text: "The ladle stops. For a while she just watches the steam. \"It finds people. That's all it does. You press a tag, and it comes for you, wherever you are.\" She sets the ladle down. \"And anything that can find you can be used to take you. So I switched it off, and I let the gulls have it.\"", journal: { kind: "lore", text: "Auntie Bao switched the rescue drone off because anything that can find you can be used to take you." }, setFlag: "bao_drone" },
            failure: { text: "\"It's a gull perch.\" She turns the radio up. Maybe another time." } },
          { id: "tag", label: "Ask her for a tag", requiresFlag: "bao_drone",
            check: { kind: "persuasion", dc: 13 },
            success: { text: "She's quiet so long you think you've blown it. Then she pulls an old tea tin from under the counter, full of little white tags on chains. She picks one and works at it with a paring knife until its number is gone. \"Now it answers to this ship and nobody else.\" She hangs it round your neck. \"Press it when you need to come home. Don't make me regret it.\"", journal: { kind: "clue", text: "Beacon tag: press it anywhere ashore, between adventures, and the Low Tide's drone flies you back." }, setFlag: BEACON },
            failure: { text: "\"Ask me again when I know you better.\" She goes back to her pot." } },
        ],
      },
      look: [
        { id: "view", label: "Look out from the deck",
          success: { text: "A mile of flat water, the lights of Lam Rua, and behind them the long dark line of the island going on and on." } },
        { id: "stern", label: "Clean out the old stern bay", requiresFlag: "gulls_job",
          check: { kind: "athletics", dc: 10 },
          success: { text: "You squeeze through the hatch into a long, curved bay that smells like a fish market in August. An hour of scraping later the gulls have given up, and daylight shows through the old launch doors. In the middle of the bay, in a cradle, sits a long white machine with its wings folded like a sleeping heron. The gulls had been nesting on its back.", journal: { kind: "clue", text: "Under the gulls' nests in the stern bay: a long white machine with folded wings. Rafa might know what it is." }, setFlag: "drone_seen", edge: "persuasion" },
          failure: { text: "You chase the gulls out and scrape what you can, but they're back on the rafters before you're done. Through the mess you make out a long white shape under the nests, with folded wings.", journal: { kind: "clue", text: "Under the gulls' nests in the stern bay: a long white machine with folded wings. Rafa might know what it is." }, setFlag: "drone_seen" } },
      ],
    },
    {
      id: "workshop",
      title: "Rafa's Workshop",
      art: "/art/workshop.png",
      music: "underground",
      text:
        "The old engine room smells of solder and sea. Rafa is bent over the skiff's motor under his work lamp. A row of old crew lockers lines one wall, and one of them has your name chalked on the door.",
      choices: [],
      talk: {
        npc: "Rafa",
        topics: [
          { id: "work", label: "Ask what he's working on",
            success: { text: "\"Same skiff. Different problem.\" He smiles, a beat late. \"There's always a different problem.\"" } },
          { id: "lockers", label: "Ask about the lockers",
            success: { text: "\"Crew lockers. Nobody's used them in years.\" He taps the one with your name on it. \"That one's yours. Leave what you don't want to carry.\"" } },
          { id: "bird", label: "Ask about the machine in the stern bay", requiresFlag: "drone_seen",
            success: { text: "His eyebrows go up. \"You found the bird?\" He wipes his hands. \"Crew-rescue drone. When this ship was at war, a sailor in trouble pressed a tag and the bird came and carried them home. From anywhere.\" He lowers his voice. \"It still works. I keep it oiled. But it only answers a crew tag, and Bao keeps every tag in a tin under the counter.\"", journal: { kind: "clue", text: "The machine is the ship's crew-rescue drone. It flies to a crew tag and carries the sailor home. Auntie Bao keeps the tags in a tin." }, setFlag: "drone_known" } },
        ],
      },
    },
  ],
};
