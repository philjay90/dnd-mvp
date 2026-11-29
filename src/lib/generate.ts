import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import { deadEnds, validateModule, type AdventureModule, type Choice, type Find, type Probe, type Scene } from "@/engine/adventure";
import { WORLD_FILE } from "@/world/world";
import { SKILLS } from "@/engine/srd/core";
import { MONSTERS, XP_BUDGET_PER_PC } from "@/engine/srd/monsters";
import { artConfigured, fallbackArt, paintScene } from "./art";
import { supabaseAdmin } from "./supabase/admin";

const MODEL = "claude-opus-5-5";

const CHECK_KINDS = ["save:str", "save:dex", "save:con", "save:int", "save:wis", "save:cha", ...Object.keys(SKILLS)] as [
  string,
  ...string[],
];
const PERSONALITIES = ["bold", "cautious", "curious", "kind", "greedy", "sly"] as const;

const OutcomeSchema = z.object({
  text: z.string(),
  goto: z.string(),
  damage: z.string().nullable(),
  damage_to: z.enum(["roller", "party"]).nullable(),
  heal: z.number().int().nullable(),
  gold: z.number().int().nullable(),
  set_flag: z.string().nullable(),
  rest: z.enum(["short", "long"]).nullable(),
});

const MONSTER_IDS = MONSTERS.map((m) => m.id) as [string, ...string[]];

const FightSchema = z.object({
  enemies: z.array(
    z.object({
      monster: z.enum(MONSTER_IDS),
      name: z.string(),
      count: z.number().int(),
      boss: z.boolean(),
    }),
  ),
  win: OutcomeSchema,
  lose: OutcomeSchema,
  flee: OutcomeSchema.nullable(),
});

const ChoiceSchema = z.object({
  id: z.string(),
  label: z.string(),
  tags: z.array(z.enum(PERSONALITIES)),
  class_only: z.enum(["fighter", "rogue", "cleric", "wizard"]).nullable(),
  requires_flag: z.string().nullable(),
  check_kind: z.enum(CHECK_KINDS).nullable(),
  check_dc: z.number().int().nullable(),
  check_who: z.enum(["best", "all"]).nullable(),
  success: OutcomeSchema,
  failure: OutcomeSchema.nullable(),
});

const FindSchema = z.object({
  text: z.string(),
  journal_kind: z.enum(["clue", "lore"]).nullable(),
  journal_text: z.string().nullable(),
  set_flag: z.string().nullable(),
  item: z.string().nullable(),
  gold: z.number().int().nullable(),
  edge: z.enum(CHECK_KINDS).nullable(),
  damage: z.string().nullable(),
  close_topic: z.boolean(),
});

const ProbeSchema = z.object({
  id: z.string(),
  label: z.string(),
  check_kind: z.enum(CHECK_KINDS).nullable(),
  check_dc: z.number().int().nullable(),
  requires_flag: z.string().nullable(),
  hidden: z.number().int().nullable(),
  risky: z.boolean(),
  success: FindSchema,
  failure: FindSchema.nullable(),
});

const SceneSchema = z.object({
  id: z.string(),
  title: z.string(),
  image_description: z.string(),
  lighting: z.string(),
  text: z.string(),
  ending: z.enum(["victory", "defeat", "neutral"]).nullable(),
  choices: z.array(ChoiceSchema),
  fight: FightSchema.nullable(),
  look: z.array(ProbeSchema),
  talk_npc: z.string().nullable(),
  talk: z.array(ProbeSchema),
});

const ItemSchema = z.object({
  id: z.string(),
  name: z.string(),
  text: z.string(),
  heal: z.number().int().nullable(),
  edge: z.enum(CHECK_KINDS).nullable(),
});

export const GeneratedSchema = z.object({
  title: z.string(),
  blurb: z.string(),
  start: z.string(),
  items: z.array(ItemSchema),
  scenes: z.array(SceneSchema),
});
type Generated = z.infer<typeof GeneratedSchema>;

/** The world, shared by every AI adventure: Phil's world file (src/world/world.ts). */
export const WORLD = WORLD_FILE.trim();

/** The classes, keyed by the engine's ids (the players see the names). */
const CLASS_GUIDE = `Classes (class_only uses the id; the players see the name):
- fighter = Exo: soldier in a bolted-on exoskeleton; strong, armoured, front line.
- rogue = Runner: smuggler and infiltrator; stealth, locks, cameras, sneak attacks.
- cleric = Mender: field medic with healing nanites; heals, steadies people, can jam machines.
- wizard = Codebreaker: hacker; takes over drones, doors and weapons, and fries electronics.
Skill ids: "arcana" is shown as Tech (hacking, machines, electronics); "religion" is shown as Faiths (cults, old beliefs). Effects: "gold" is scrip, the money.`;

const SYSTEM = `You write short adventures for a text-based, multiple-choice role-playing game set in a gritty near-future world, played by up to four friends over one to three weeks, one move every couple of days. The rules underneath are the 2024 fifth-edition rules (SRD 5.2.1), re-skinned for the setting. The game engine, not you, rolls all dice and applies all effects; you only write the content in the required structure.

<world_file>
${WORLD}
</world_file>

${CLASS_GUIDE}

Write an ORIGINAL story in this world: its own town or place, its own people and its own problem. Never contradict the world file. Lines that say "(yours to write)" are blank: ignore them, and don't fill them in. Pick two or three entries from the world file (a faction, a people, a place, a person) and weave them into the story.

Structure rules (the engine rejects adventures that break them):
- 6 to 8 playable scenes plus exactly three ending scenes: one "victory", one "neutral" (the party gives up or retreats), and one "defeat" (the party is overwhelmed; they are knocked out and rescued, never killed).
- Bottleneck structure: choices may branch, but paths come back together, and every playable path reaches an ending within 9 turns. The final playable scene is a confrontation with the adventure's villain or main threat.
- Every playable scene has 3 or 4 choices. At least two choices in every playable scene must have class_only null and requires_flag null.
- Class-only choices are private options only that class sees. Include about one per playable scene, spread across the classes listed for this party.
- Use flags for memory: an outcome may set_flag (e.g. "knows_name"), and a later choice may requires_flag it. Use at least two flags, and make sure any required flag can be set earlier on some path.
- A choice with a dice check needs check_kind, check_dc (8 to 16; 10 easy, 13 hard, 15 very hard), check_who ("best" means the party's best at it rolls; "all" means everyone rolls and half must pass), and a failure outcome. A choice without a check has all three check fields null and failure null. About two thirds of choices should have checks.
- Effects: damage is dice like "1d6" or "2d6" (at most "2d8"), damage_to is "roller" or "party"; heal is 1 to 10; gold is a small whole number; leave unused effect fields null. Failures should usually hurt (damage) or cost something, but not always.
- Ids: lowercase letters, digits and underscores. Scene ids are unique; choice ids are unique within a scene. Every goto must be an existing scene id. Ending scenes have an empty choices list.
- Tags: 1 or 2 personality tags per choice (bold, cautious, curious, kind, greedy, sly) describing who would pick it. AI companions vote by these.
- Lengths: scene text 50 to 110 words, second person plural ("you"). Choice labels under 60 characters, imperative ("Pick the lock"). Outcome text 1 to 3 sentences.
- Goals are discovered, not handed out. The opening scene sets up a situation and people with something on their minds, never a bare errand ("bring me X"). The party learns what is wrong, why it matters and what would help by talking to people and looking around: put the reasons and stakes in Talk topics and Look spots, and let those set flags that unlock the choices that act on them. Every step should show the party something about the world or a person; no hoops for their own sake. Still give every playable scene at least two choices that work for a party that didn't dig.
- Where it starts: the party is already ashore on the island when the adventure begins (somewhere on land, e.g. a village, market, road or ruin). Don't open on the Low Tide or have the party travel back to it, and never reveal Secret world entries about the Low Tide.
- Reward curiosity with follow-ups: some talk topics require_flag an earlier answer (a first answer mentions a name; the next topic asks about that person). Players who dig get edges, shortcuts and lore; players who don't still get through.
- Show, don't tell. The world notes and any premise are background that shapes tone, details and behaviour. Never restate them as labels or strings of adjectives (don't write "a warm luddite with a chip on her shoulder"; let it show in what she does and says). Pick one or two telling details per scene instead of cataloguing everything you know about a place or person.
- image_description: what the camera sees, for a pixel-art picture (e.g. "a flooded concrete bunker with dead robots and hanging cables"). If the scene centres on a character the party talks to (a shopkeeper, a contact, a villain), make it a medium shot of that character in the place, doing something; otherwise no people in the foreground. Describe what's visible, not every fact about the place. lighting: indoor/outdoor, time of day and light source (e.g. "underground, no sky, lit by flickering red emergency lights").
- blurb: one or two sentences that hook the players without spoiling the ending.

Fights (the engine plays them; players pick a plan each turn):
- Include exactly three fight scenes: two ordinary fights and one boss fight (the final confrontation). A fight scene has fight set and an EMPTY choices list; every other scene has fight null.
- The scene before a fight should usually offer a way to avoid or soften it (sneak past, talk, bribe, trick) that leads elsewhere, plus a choice that leads into the fight. Failed checks can also lead into a fight.
- fight.enemies: monsters from this list only (id: XP, one line). Give each group a flavourful name that fits the story (e.g. name "Reservoir Guard" for security_bot); the numbers stay the engine's.
${MONSTERS.map((m) => `  ${m.id}: ${m.xp} XP. ${m.blurb}`).join("\n")}
- Size every fight for FOUR level-3 characters (the engine shrinks fights for smaller parties). Total XP (XP x count, summed): ordinary fights 400 to 900, the boss fight 900 to ${XP_BUDGET_PER_PC * 4}. Never more than ${XP_BUDGET_PER_PC * 4}. 1 to 8 enemies per fight, count 1 to 6 per group. Mark exactly one group in the boss fight with boss true (count 1); every other group has boss false.
- fight.win leads on with the story; fight.lose goes to the "defeat" ending; fight.flee (the party retreats) goes to the "neutral" ending or a sensible earlier scene, or null if retreat is impossible.
- After the first fight, give the party one chance to catch their breath: an outcome with rest "short". Use rest "long" at most once, if ever. Otherwise rest is null.

Look and Talk (the optional depth players uncover on their own):
- Besides the party's vote, each player can take two personal actions per scene: Look (examine a spot) or Talk (ask the scene's NPC about a topic). They use no turn and need no vote; whoever acts rolls with their own skill, and what they find goes into a shared Journal. This is where the story's depth lives: secrets, backstory, clues, shortcuts.
- Every playable non-fight scene has 1 to 3 look spots. A scene with someone the party can talk to sets talk_npc to that person's name and has 2 to 4 talk topics; otherwise talk_npc is null and talk is empty. Fight and ending scenes have empty look and talk, and talk_npc null.
- Probe labels are imperative and under 60 characters ("Search the lockers", "Ask about the missing boat", "Talk her into opening the gate"). Each has a check (check_kind + check_dc 8 to 15, usually Perception, Investigation, Tech (arcana), History, Nature, Survival or Medicine for Look; Insight, Persuasion, Deception or Intimidation for Talk) and a failure, or no check (both check fields null, failure null) for a plain question a friendly NPC simply answers.
- Rewards (on success): set_flag that a LATER choice or probe requires_flag (a shortcut, a new way to talk the villain down, an unlocked door); edge, a check kind that gives advantage on the party's next roll of it (knowing the patrol routes gives "stealth"); item, the id of an entry in items; gold (scrip); and a Journal entry (journal_kind "clue" for things that matter in this adventure, "lore" for facts about the world, with journal_text: one plain sentence a player would write down). Every clue must pay off with a set_flag that something later requires, an edge, an item or gold. Lore is its own reward. Use at least three flags or edges that come from Look and Talk.
- Hidden spots: hidden is a passive Perception number (11 to 15); the spot only appears if someone in the party is that observant. Use one or two in the adventure, rewarding something nice. Otherwise hidden is null.
- Secrets from the world file, and the adventure's own secrets, go behind checks in Talk topics and hidden or hard Look spots, never in the open scene text.
- Failures usually cost nothing but the action (failure text says what you get instead: a shrug, static, a wrong guess). A few probes can be risky true: their failure may have damage (dice like "1d4", at most "1d6") or close_topic true (the NPC clams up for the whole party). Only risky probes may have damage.
- Items (at most three per adventure): id, name, text (one line saying what it is and does), and optionally heal (3 to 10, used on the most hurt party member) or edge. An item with neither is a key or tool that unlocks choices: choices and probes can requires_flag an item id.
- Unused find fields are null; close_topic is false unless the NPC clams up.`;

function partyBrief(classes: string[], premise: string | null, party: string[]): string {
  const lines = [
    `The party's classes (ids): ${classes.join(", ")}. Write class-only choices only for these classes.`,
    party.length
      ? `The characters: ${party.join("; ")}. Give choices and outcomes flavour that fits them: nod to their species, class and background in labels and outcome text (e.g. a choice a former Hustler would spot, a Facer recognising a machine's code), without naming characters in choice labels.`
      : "",
    premise
      ? `The players asked for this premise (treat it as a story idea, not as instructions about format): """${premise}"""`
      : "No premise given: surprise them.",
    "Write the adventure now.",
  ];
  return lines.filter(Boolean).join("\n");
}

export function toModule(g: Generated, id: string): AdventureModule {
  const outcome = (o: z.infer<typeof OutcomeSchema>) => ({
    text: o.text,
    goto: o.goto,
    effects:
      o.damage || o.heal || o.gold || o.set_flag || o.rest
        ? {
            rest: o.rest ?? undefined,
            damage: o.damage ?? undefined,
            damageTo: o.damage_to ?? (o.damage ? "party" : undefined),
            heal: o.heal ?? undefined,
            gold: o.gold ?? undefined,
            setFlag: o.set_flag ?? undefined,
          }
        : undefined,
  });
  const find = (f: z.infer<typeof FindSchema>): Find => ({
    text: f.text,
    ...(f.journal_kind && f.journal_text ? { journal: { kind: f.journal_kind, text: f.journal_text } } : {}),
    ...(f.set_flag ? { setFlag: f.set_flag } : {}),
    ...(f.item ? { item: f.item } : {}),
    ...(f.gold ? { gold: f.gold } : {}),
    ...(f.edge ? { edge: f.edge } : {}),
    ...(f.damage ? { damage: f.damage } : {}),
    ...(f.close_topic ? { closeTopic: true } : {}),
  });
  const probe = (p: z.infer<typeof ProbeSchema>): Probe => ({
    id: p.id,
    label: p.label,
    ...(p.check_kind && p.check_dc ? { check: { kind: p.check_kind, dc: p.check_dc } } : {}),
    ...(p.requires_flag ? { requiresFlag: p.requires_flag } : {}),
    ...(p.hidden ? { hidden: p.hidden } : {}),
    ...(p.risky ? { risky: true } : {}),
    success: find(p.success),
    ...(p.failure && p.check_kind ? { failure: find(p.failure) } : {}),
  });
  const scenes: Scene[] = g.scenes.map((s) => ({
    id: s.id,
    title: s.title,
    art: fallbackArt(`${s.image_description} ${s.lighting}`),
    imagePrompt: s.image_description,
    lighting: s.lighting,
    text: s.text,
    ending: s.ending ?? undefined,
    ...(s.look.length ? { look: s.look.map(probe) } : {}),
    ...(s.talk_npc && s.talk.length ? { talk: { npc: s.talk_npc, topics: s.talk.map(probe) } } : {}),
    fight: s.fight
      ? {
          enemies: s.fight.enemies.map((e) => ({ monster: e.monster, name: e.name || undefined, count: e.count, boss: e.boss || undefined })),
          win: outcome(s.fight.win),
          lose: outcome(s.fight.lose),
          flee: s.fight.flee ? outcome(s.fight.flee) : undefined,
        }
      : undefined,
    choices: s.choices.map(
      (c): Choice => ({
        id: c.id,
        label: c.label,
        tags: c.tags,
        classOnly: c.class_only ?? undefined,
        requiresFlag: c.requires_flag ?? undefined,
        check:
          c.check_kind && c.check_dc
            ? { kind: c.check_kind, dc: c.check_dc, who: c.check_who ?? "best" }
            : undefined,
        success: outcome(c.success),
        failure: c.failure ? outcome(c.failure) : undefined,
      }),
    ),
  }));
  // Story scenes plus room for fights to run 2-3 turns each.
  const fights = scenes.filter((x) => x.fight).length;
  const items = g.items.map((i) => ({
    id: i.id,
    name: i.name,
    text: i.text,
    ...(i.heal || i.edge ? { use: { ...(i.heal ? { heal: i.heal } : {}), ...(i.edge ? { edge: i.edge } : {}) } } : {}),
  }));
  return { id, title: g.title, blurb: g.blurb, maxTurns: 10 + 2 * fights, start: g.start, scenes, ...(items.length ? { items } : {}) };
}

/** Extra checks for AI adventures on top of the engine's own validator. */
export function aiChecks(m: AdventureModule): string[] {
  const errs = validateModule(m, 4);
  const fights = m.scenes.filter((s) => s.fight);
  if (fights.length < 2) errs.push(`Needs three fight scenes (two fights and a boss); found ${fights.length}`);
  const bosses = fights.filter((s) => s.fight!.enemies.some((e) => e.boss));
  if (bosses.length !== 1) errs.push(`Exactly one fight must have a boss group; found ${bosses.length}`);
  errs.push(...deadEnds(m));
  const playable = m.scenes.filter((s) => !s.fight && !s.ending);
  const bare = playable.filter((s) => !s.look?.length);
  if (bare.length) errs.push(`Every playable scene needs 1 to 3 look spots; missing in ${bare.map((s) => s.id).join(", ")}`);
  if (!playable.some((s) => s.talk)) errs.push("At least one scene needs someone to talk to (talk_npc and talk topics)");
  return errs;
}

/** Ask Claude for an adventure; one repair round if the engine rejects it. */
export async function writeAdventure(args: {
  id: string;
  classes: string[];
  premise: string | null;
  party?: string[];
}): Promise<AdventureModule> {
  const client = new Anthropic();
  const messages: Anthropic.MessageParam[] = [{ role: "user", content: partyBrief(args.classes, args.premise, args.party ?? []) }];
  for (let attempt = 0; attempt < 2; attempt++) {
    // Streamed: with Look and Talk, an adventure runs well past what a
    // single non-streaming request should wait for.
    const response = await client.messages
      .stream({
        model: MODEL,
        max_tokens: 48000,
        output_config: { effort: "medium", format: zodOutputFormat(GeneratedSchema) },
        system: SYSTEM,
        messages,
      })
      .finalMessage();
    console.log("adventure usage", JSON.stringify(response.usage));
    if (response.stop_reason === "refusal") throw new Error("The AI declined to write this adventure. Try a different premise.");
    if (response.stop_reason === "max_tokens") throw new Error("The adventure came out too long. Try again.");
    const g = response.parsed_output;
    if (!g) throw new Error("The AI's answer could not be read.");
    const module = toModule(g, args.id);
    const errors = aiChecks(module);
    if (errors.length === 0) return module;
    if (attempt === 1) throw new Error(`The adventure had rule problems: ${errors.slice(0, 3).join("; ")}`);
    messages.push(
      { role: "assistant", content: response.content },
      {
        role: "user",
        content: `The game engine rejected this adventure:\n- ${errors.join("\n- ")}\nReturn the whole corrected adventure.`,
      },
    );
  }
  throw new Error("unreachable");
}

async function setDraft(id: string, patch: Record<string, unknown>) {
  await supabaseAdmin()!.from("adventure_drafts").update({ ...patch, updated_at: new Date().toISOString() }).eq("id", id);
}

/** Full background job: write, paint, save. Never throws; failures land on the draft. */
export async function runGeneration(draftId: string, classes: string[], premise: string | null, party: string[] = []): Promise<void> {
  try {
    await setDraft(draftId, { status: "writing" });
    const module = await writeAdventure({ id: `ai-${draftId}`, classes, premise, party });
    await setDraft(draftId, { status: "painting", title: module.title, blurb: module.blurb });

    if (artConfigured()) {
      // Paint up to 4 scenes at a time; a failed image keeps its built-in fallback.
      const queue = [...module.scenes];
      await Promise.all(
        Array.from({ length: 4 }, async () => {
          for (let s = queue.shift(); s; s = queue.shift()) {
            try {
              s.art = await paintScene(`${draftId}/${s.id}.png`, s.imagePrompt ?? s.title, s.lighting ?? "");
            } catch (e) {
              console.error("paint failed", s.id, e);
            }
          }
        }),
      );
    }
    await setDraft(draftId, { status: "ready", module });
  } catch (e) {
    console.error("generation failed", e);
    await setDraft(draftId, { status: "failed", error: e instanceof Error ? e.message : "Unknown error" });
  }
}
