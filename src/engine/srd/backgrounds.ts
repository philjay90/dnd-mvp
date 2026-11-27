/**
 * The 4 backgrounds in SRD 5.2.1 (CC-BY-4.0).
 * In the 2024 rules the background, not the species, raises ability scores:
 * +2 to one of its three abilities and +1 to another.
 */
import type { Ability, SkillId } from "./core";

export interface Background {
  id: string;
  name: string;
  blurb: string;
  abilities: [Ability, Ability, Ability];
  feat: string;
  skills: [SkillId, SkillId];
  tool: string;
}

export const BACKGROUNDS: Background[] = [
  {
    id: "acolyte",
    name: "Acolyte",
    blurb: "You served in a temple and learned a little divine magic.",
    abilities: ["int", "wis", "cha"],
    feat: "magic_initiate_cleric",
    skills: ["insight", "religion"],
    tool: "Calligrapher's Supplies",
  },
  {
    id: "criminal",
    name: "Criminal",
    blurb: "You made a living in the shadows. Quick hands, quicker reflexes.",
    abilities: ["dex", "con", "int"],
    feat: "alert",
    skills: ["sleight_of_hand", "stealth"],
    tool: "Thieves' Tools",
  },
  {
    id: "sage",
    name: "Sage",
    blurb: "Years among books gave you knowledge and a spark of arcane magic.",
    abilities: ["con", "int", "wis"],
    feat: "magic_initiate_wizard",
    skills: ["arcana", "history"],
    tool: "Calligrapher's Supplies",
  },
  {
    id: "soldier",
    name: "Soldier",
    blurb: "You trained for war. You hit hard and know how to take a hit.",
    abilities: ["str", "dex", "con"],
    feat: "savage_attacker",
    skills: ["athletics", "intimidation"],
    tool: "Gaming Set",
  },
];

export const FEATS: Record<string, { name: string; text: string }> = {
  alert: { name: "Alert", text: "Add your proficiency bonus to initiative; swap initiative with an ally." },
  magic_initiate_cleric: { name: "Magic Initiate (Cleric)", text: "Two cleric cantrips and one 1st-level cleric spell, once per long rest for free." },
  magic_initiate_wizard: { name: "Magic Initiate (Wizard)", text: "Two wizard cantrips and one 1st-level wizard spell, once per long rest for free." },
  savage_attacker: { name: "Savage Attacker", text: "Once per turn, roll weapon damage twice and keep the higher." },
  tough: { name: "Tough", text: "+2 hit points per level." },
};

export function getBackground(id: string): Background {
  const b = BACKGROUNDS.find((x) => x.id === id);
  if (!b) throw new Error(`Unknown background: ${id}`);
  return b;
}
