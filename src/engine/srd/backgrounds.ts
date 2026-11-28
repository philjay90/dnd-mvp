/**
 * The 4 backgrounds in SRD 5.2.1 (CC-BY-4.0), re-flavoured for the world
 * (ids and numbers unchanged): Acolyte = Clinic Hand, Criminal = Hustler,
 * Sage = Archivist, Soldier = Conscript.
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
    name: "Clinic Hand",
    blurb: "You worked a free clinic in the slums and learned a couple of nanite programs.",
    abilities: ["int", "wis", "cha"],
    feat: "magic_initiate_cleric",
    skills: ["insight", "religion"],
    tool: "Med Kit",
  },
  {
    id: "criminal",
    name: "Hustler",
    blurb: "You hustled for scraps under the war machines. Quick hands, quicker reflexes.",
    abilities: ["dex", "con", "int"],
    feat: "alert",
    skills: ["sleight_of_hand", "stealth"],
    tool: "Bypass Kit",
  },
  {
    id: "sage",
    name: "Archivist",
    blurb: "You salvaged old data for a living. You know history, and a couple of hacks.",
    abilities: ["con", "int", "wis"],
    feat: "magic_initiate_wizard",
    skills: ["arcana", "history"],
    tool: "Data Rig",
  },
  {
    id: "soldier",
    name: "Conscript",
    blurb: "You were drafted into a war you didn't choose. You hit hard and know how to take a hit.",
    abilities: ["str", "dex", "con"],
    feat: "savage_attacker",
    skills: ["athletics", "intimidation"],
    tool: "Card Deck",
  },
];

export const FEATS: Record<string, { name: string; text: string }> = {
  alert: { name: "Alert", text: "Add your proficiency bonus to initiative; swap initiative with an ally." },
  magic_initiate_cleric: { name: "Nanite Starter (Mender)", text: "Two basic Mender programs and one 1st-level Mender program, once per long rest for free." },
  magic_initiate_wizard: { name: "Hack Starter (Codebreaker)", text: "Two basic Codebreaker tricks and one 1st-level hack, once per long rest for free." },
  savage_attacker: { name: "Savage Attacker", text: "Once per turn, roll weapon damage twice and keep the higher." },
  tough: { name: "Tough", text: "+2 hit points per level." },
};

export function getBackground(id: string): Background {
  const b = BACKGROUNDS.find((x) => x.id === id);
  if (!b) throw new Error(`Unknown background: ${id}`);
  return b;
}
