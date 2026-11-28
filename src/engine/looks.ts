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
      { id: "grey", label: "Grey", prompt: "grey skin" },
      { id: "green", label: "Green", prompt: "grey-green skin" },
      { id: "red", label: "Red", prompt: "crimson skin" },
      { id: "blue", label: "Blue", prompt: "ashen blue skin" },
    ],
  },
  {
    id: "hair",
    label: "Hair",
    options: [
      { id: "bald", label: "Bald", prompt: "bald head" },
      { id: "short", label: "Short", prompt: "short hair" },
      { id: "long", label: "Long", prompt: "long flowing hair" },
      { id: "braids", label: "Braids", prompt: "braided hair" },
      { id: "wild", label: "Wild", prompt: "wild untamed hair" },
      { id: "topknot", label: "Topknot", prompt: "hair in a topknot" },
      { id: "hood", label: "Hood", prompt: "wearing a deep hood" },
    ],
  },
  {
    id: "hairColor",
    label: "Hair colour",
    options: [
      { id: "black", label: "Black", prompt: "black" },
      { id: "brown", label: "Brown", prompt: "brown" },
      { id: "auburn", label: "Auburn", prompt: "auburn" },
      { id: "red", label: "Red", prompt: "fiery red" },
      { id: "blond", label: "Blond", prompt: "blond" },
      { id: "white", label: "White", prompt: "white" },
      { id: "grey", label: "Grey", prompt: "grey" },
      { id: "blue", label: "Blue", prompt: "dark blue" },
    ],
  },
  {
    id: "face",
    label: "Face",
    options: [
      { id: "clean", label: "Clean", prompt: "clean-shaven" },
      { id: "stubble", label: "Stubble", prompt: "stubble" },
      { id: "beard", label: "Beard", prompt: "a short beard" },
      { id: "longbeard", label: "Long beard", prompt: "a long braided beard" },
      { id: "scar", label: "Scar", prompt: "a scar across the face" },
      { id: "tattoo", label: "Tattoos", prompt: "facial tattoos" },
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
    ],
  },
  {
    id: "colour",
    label: "Outfit colour",
    options: [
      { id: "crimson", label: "Crimson", prompt: "crimson" },
      { id: "green", label: "Green", prompt: "forest green" },
      { id: "blue", label: "Blue", prompt: "royal blue" },
      { id: "black", label: "Black", prompt: "black" },
      { id: "ochre", label: "Ochre", prompt: "ochre" },
      { id: "violet", label: "Violet", prompt: "violet" },
      { id: "white", label: "White", prompt: "white" },
    ],
  },
];

/** A sensible starting look for a species and class (players can change all of it). */
export function defaultLook(c: Pick<CharacterChoices, "speciesId" | "variantId" | "classId">): Look {
  const skin = { orc: "green", goliath: "grey", tiefling: "red" }[c.speciesId] ?? (c.variantId === "drow" ? "blue" : "fair");
  const face = c.speciesId === "dwarf" ? "longbeard" : "clean";
  const hair = c.classId === "rogue" ? "hood" : c.speciesId === "dragonborn" ? "bald" : "short";
  const colour = { fighter: "crimson", rogue: "black", cleric: "white", wizard: "blue" }[c.classId] ?? "ochre";
  return { build: c.classId === "fighter" ? 3 : 2, age: 2, skin, hair, hairColor: "brown", face, expression: "determined", colour };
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

const CLASS_OUTFIT: Record<string, string> = {
  fighter: "chain mail armour with a tabard",
  rogue: "dark leather armour and a cloak",
  cleric: "chain shirt and holy vestments with a holy symbol",
  wizard: "scholar's robes with arcane embroidery",
};

const SPECIES_LOOK: Record<string, [noun: string, detail: string]> = {
  dragonborn: ["dragonborn", "a dragon-like humanoid with a scaled reptilian head and no hair"],
  dwarf: ["dwarf", "short and stocky"],
  elf: ["elf", "long pointed ears"],
  gnome: ["gnome", "tiny, with a big nose and bright eyes"],
  goliath: ["goliath", "a towering giant-kin with stony skin markings"],
  halfling: ["halfling", "small and nimble"],
  human: ["human", ""],
  orc: ["orc", "small tusks"],
  tiefling: ["tiefling", "curved horns"],
};

/** The Retro Diffusion prompt for a character's portrait. */
export function portraitPrompt(c: CharacterChoices & { look?: Look }): string {
  const look = cleanLook(c.look, c);
  const opt = (cat: LookCategory["id"]) =>
    LOOK_CATEGORIES.find((x) => x.id === cat)!.options.find((o) => o.id === look[cat])!.prompt;
  let [noun, detail] = SPECIES_LOOK[c.speciesId] ?? [c.speciesId, ""];
  if (c.speciesId === "dragonborn" && c.variantId) detail += `, ${c.variantId} scales`;
  if (c.variantId === "drow") noun = "drow elf";
  const hair = look.hair === "bald" || look.hair === "hood" ? opt("hair") : `${opt("hairColor")} ${opt("hair")}`;
  const skin = c.speciesId === "dragonborn" ? null : opt("skin");
  return [
    `head and shoulders portrait of ${/^[aeiou]/.test(noun) ? "an" : "a"} ${noun} ${c.classId}`,
    detail || null,
    `${AGE_STEPS[look.age]}, ${BUILD_STEPS[look.build]} build`,
    skin,
    c.speciesId === "dragonborn" ? null : hair,
    c.speciesId === "dragonborn" && !["scar", "tattoo"].includes(look.face) ? null : opt("face"),
    opt("expression"),
    `wearing ${opt("colour")} ${CLASS_OUTFIT[c.classId] ?? "adventuring clothes"}`,
    "plain dark background, facing the viewer",
  ]
    .filter(Boolean)
    .join(", ");
}
