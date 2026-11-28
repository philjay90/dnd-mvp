/**
 * A character's LOOK: a few simple options that, with species, class and
 * background, become the prompt for their pixel-art portrait. Stored inside
 * the character's choices, so it travels with the character everywhere.
 */
import type { CharacterChoices } from "./character";

export interface Look {
  /** 0 slight ... 4 hulking */
  build: number;
  /** 0 young ... 4 old */
  age: number;
  skin: string;
  hair: string;
  hairColor: string;
  face: string;
  expression: string;
  colour: string;
}

export const BUILD_STEPS = ["slight", "lean", "average", "broad", "hulking"];
export const AGE_STEPS = ["young", "youthful", "in their prime", "weathered", "old"];

export interface LookCategory {
  id: Exclude<keyof Look, "build" | "age">;
  label: string;
  options: { id: string; label: string; prompt: string }[];
}

export const LOOK_CATEGORIES: LookCategory[] = [
  {
    id: "skin",
    label: "Skin",
    options: [
      { id: "pale", label: "Pale", prompt: "pale skin" },
      { id: "fair", label: "Fair", prompt: "fair skin" },
      { id: "olive", label: "Olive", prompt: "olive skin" },
      { id: "brown", label: "Brown", prompt: "brown skin" },
      { id: "dark", label: "Dark", prompt: "dark brown skin" },
      { id: "sunburnt", label: "Sunburnt", prompt: "sunburnt, dusty skin" },
      { id: "synthetic", label: "Synthetic", prompt: "smooth synthetic skin with faint seams" },
    ],
  },
  {
    id: "hair",
    label: "Hair",
    options: [
      { id: "bald", label: "Bald", prompt: "shaved head" },
      { id: "short", label: "Short", prompt: "short cropped hair" },
      { id: "long", label: "Long", prompt: "long hair" },
      { id: "braids", label: "Braids", prompt: "braided hair" },
      { id: "undercut", label: "Undercut", prompt: "undercut hair with shaved sides" },
      { id: "messy", label: "Messy", prompt: "messy unwashed hair" },
      { id: "hood", label: "Hood", prompt: "wearing a dusty hood" },
    ],
  },
  {
    id: "hairColor",
    label: "Hair colour",
    options: [
      { id: "black", label: "Black", prompt: "black" },
      { id: "brown", label: "Brown", prompt: "brown" },
      { id: "auburn", label: "Auburn", prompt: "auburn" },
      { id: "blond", label: "Blond", prompt: "blond" },
      { id: "white", label: "White", prompt: "white" },
      { id: "grey", label: "Grey", prompt: "grey" },
      { id: "dyed", label: "Dyed", prompt: "dyed teal" },
    ],
  },
  {
    id: "face",
    label: "Face",
    options: [
      { id: "clean", label: "Clean", prompt: "clean-shaven" },
      { id: "stubble", label: "Stubble", prompt: "stubble" },
      { id: "beard", label: "Beard", prompt: "a short beard" },
      { id: "scar", label: "Scar", prompt: "a scar across the face" },
      { id: "eye", label: "Cyber eye", prompt: "one glowing cybernetic eye" },
      { id: "jaw", label: "Metal jaw", prompt: "a scratched metal jaw plate" },
      { id: "mask", label: "Rebreather", prompt: "a rebreather mask over the mouth" },
      { id: "goggles", label: "Goggles", prompt: "dusty goggles pushed up on the forehead" },
    ],
  },
  {
    id: "expression",
    label: "Expression",
    options: [
      { id: "determined", label: "Determined", prompt: "determined expression" },
      { id: "grin", label: "Grinning", prompt: "cocky grin" },
      { id: "stern", label: "Stern", prompt: "stern expression" },
      { id: "calm", label: "Calm", prompt: "calm, kind expression" },
      { id: "sly", label: "Sly", prompt: "sly smirk" },
      { id: "weary", label: "Weary", prompt: "weary, haunted eyes" },
      { id: "blank", label: "Blank", prompt: "blank, unreadable expression" },
    ],
  },
  {
    id: "colour",
    label: "Outfit colour",
    options: [
      { id: "rust", label: "Rust", prompt: "rust red" },
      { id: "olive", label: "Olive drab", prompt: "olive drab" },
      { id: "navy", label: "Navy", prompt: "faded navy" },
      { id: "black", label: "Black", prompt: "black" },
      { id: "ochre", label: "Ochre", prompt: "dusty ochre" },
      { id: "orange", label: "Hi-vis", prompt: "faded hi-vis orange" },
      { id: "white", label: "White", prompt: "grubby white" },
    ],
  },
];

/** A sensible starting look for a species and class (players can change all of it). */
export function defaultLook(c: Pick<CharacterChoices, "speciesId" | "variantId" | "classId">): Look {
  const skin = c.speciesId === "facer" ? "synthetic" : c.speciesId === "scrapper" ? "sunburnt" : "fair";
  const face = c.speciesId === "augment" ? "eye" : c.speciesId === "rigged" ? "jaw" : "clean";
  const hair = c.classId === "rogue" ? "hood" : c.speciesId === "heavy" ? "bald" : "short";
  const colour = { fighter: "olive", rogue: "black", cleric: "white", wizard: "navy" }[c.classId] ?? "ochre";
  return { build: c.classId === "fighter" || c.speciesId === "heavy" ? 3 : 2, age: 2, skin, hair, hairColor: "brown", face, expression: "determined", colour };
}

/** Keep only known values; fill anything missing from the default. */
export function cleanLook(raw: unknown, c: Pick<CharacterChoices, "speciesId" | "variantId" | "classId">): Look {
  const base = defaultLook(c);
  const r = (raw ?? {}) as Record<string, unknown>;
  const step = (v: unknown, d: number) => (Number.isInteger(v) && (v as number) >= 0 && (v as number) <= 4 ? (v as number) : d);
  const out: Look = { ...base, build: step(r.build, base.build), age: step(r.age, base.age) };
  for (const cat of LOOK_CATEGORIES) {
    const v = r[cat.id];
    if (typeof v === "string" && cat.options.some((o) => o.id === v)) out[cat.id] = v;
  }
  return out;
}

const CLASS_OUTFIT: Record<string, [noun: string, outfit: string]> = {
  fighter: ["exo soldier", "a battered powered exoskeleton frame bolted over armour plates"],
  rogue: ["smuggler", "a patched padded jacket with a scarf and many pockets"],
  cleric: ["field medic", "a worn armoured vest with a medical cross and a nanite injector pack"],
  wizard: ["hacker", "a hooded work jacket with cables, a wrist terminal and a headset"],
};

const SPECIES_LOOK: Record<string, [noun: string, detail: string]> = {
  human: ["human", ""],
  facer: ["android", "an android with a lifelike human face, thin seams at the jaw and temples, a jointed metal neck"],
  augment: ["cyborg", "cybernetic implants and replacement metal parts"],
  heavy: ["giant labourer", "a towering, heavily muscled gene-modified human"],
  scrapper: ["slum survivor", "tough and wiry with dirt and old burns"],
  rigged: ["weaponised cyborg", "a glowing weapon emitter built into the chest and armour plating under the skin"],
};

/** The Retro Diffusion prompt for a character's portrait. */
export function portraitPrompt(c: CharacterChoices & { look?: Look }): string {
  const look = cleanLook(c.look, c);
  const opt = (cat: LookCategory["id"]) =>
    LOOK_CATEGORIES.find((x) => x.id === cat)!.options.find((o) => o.id === look[cat])!.prompt;
  const [noun, detail] = SPECIES_LOOK[c.speciesId] ?? [c.speciesId, ""];
  const [role, outfit] = CLASS_OUTFIT[c.classId] ?? ["drifter", "worn work clothes"];
  const hair = look.hair === "bald" || look.hair === "hood" ? opt("hair") : `${opt("hairColor")} ${opt("hair")}`;
  const who = `${noun} ${role}`;
  return [
    `head and shoulders portrait of ${/^[aeiou]/.test(who) ? "an" : "a"} ${who}, gritty near-future sci-fi`,
    detail || null,
    `${AGE_STEPS[look.age]}, ${BUILD_STEPS[look.build]} build`,
    opt("skin"),
    hair,
    c.speciesId === "facer" && look.face === "clean" ? null : opt("face"),
    opt("expression"),
    `wearing ${outfit}, in ${opt("colour")} tones`,
    "plain dark background, facing the viewer",
  ]
    .filter(Boolean)
    .join(", ");
}
