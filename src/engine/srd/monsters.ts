/**
 * Enemies the game can use. Each one runs on an SRD 5.2.1 (CC-BY-4.0) stat
 * block (named in the comment), trimmed to what a level-3 party can face;
 * only the names and flavour are new. Adventures (hand-written or AI) may only
 * use these ids; they can rename them ("Reservoir Guard" using the security
 * bot stats) but never change the numbers. That keeps every fight balanced
 * by the engine, not by the AI.
 *
 * Simplifications for the MVP: each monster has one attack profile (repeated
 * for multiattack); riders like poison, paralysis or grapples are left out.
 *
 * TODO(rules-check): numbers were entered from memory and must be checked
 * against the SRD 5.2.1 stat blocks before friends play.
 */

export interface Monster {
  id: string;
  name: string;
  /** Experience points, used to size fights for the party. */
  xp: number;
  ac: number;
  hp: number;
  toHit: number;
  damage: string;
  damageType: string;
  /** Attacks per round. */
  attacks: number;
  attackName: string;
  /** Dexterity saving throw bonus (for Arc Burst etc.). */
  dexSave: number;
  /** A machine (drones, bots, mechs): Menders and Codebreakers can jam these. */
  machine?: boolean;
  /** One line for the fight screen. */
  blurb: string;
}

export const MONSTERS: Monster[] = [
  // SRD Giant Rat
  { id: "scav_drone", name: "Scav Drone", xp: 25, ac: 13, hp: 7, toHit: 5, damage: "1d4+3", damageType: "slashing", attacks: 1, attackName: "slices", dexSave: 3, machine: true, blurb: "A buzzing scrap-picker drone with cutting arms. Comes in swarms." },
  // SRD Giant Crab (used by the tutorial)
  { id: "reef_crab", name: "Reef Crab", xp: 25, ac: 15, hp: 13, toHit: 3, damage: "1d8+1", damageType: "bludgeoning", attacks: 1, attackName: "pinches", dexSave: 2, blurb: "A crab the size of a car, grown huge on the bay's war-wreck runoff." },
  // SRD Bandit
  { id: "raider", name: "Raider", xp: 25, ac: 12, hp: 11, toHit: 3, damage: "1d6+1", damageType: "slashing", attacks: 1, attackName: "slashes", dexSave: 1, blurb: "A river pirate with a machete and nothing to lose." },
  // SRD Cultist
  { id: "zealot", name: "Zealot", xp: 25, ac: 12, hp: 9, toHit: 3, damage: "1d6+1", damageType: "slashing", attacks: 1, attackName: "stabs", dexSave: 1, blurb: "A fanatic who believes the station will lift the faithful. Poorly trained." },
  // SRD Goblin Warrior
  { id: "hunter_drone", name: "Hunter Drone", xp: 50, ac: 15, hp: 10, toHit: 4, damage: "1d6+2", damageType: "piercing", attacks: 1, attackName: "shoots", dexSave: 2, machine: true, blurb: "A small, fast gun drone. Hard to pin down." },
  // SRD Skeleton
  { id: "security_bot", name: "Security Bot", xp: 50, ac: 14, hp: 13, toHit: 5, damage: "1d6+3", damageType: "piercing", attacks: 1, attackName: "shoots", dexSave: 3, machine: true, blurb: "An old guard robot still following orders nobody remembers giving." },
  // SRD Zombie
  { id: "junk_walker", name: "Junk Walker", xp: 50, ac: 8, hp: 15, toHit: 3, damage: "1d8+1", damageType: "bludgeoning", attacks: 1, attackName: "slams", dexSave: -2, machine: true, blurb: "A broken labour robot, slow and lurching, hard to put down." },
  // SRD Wolf
  { id: "dog_unit", name: "Dog Unit", xp: 50, ac: 12, hp: 11, toHit: 4, damage: "2d4+2", damageType: "piercing", attacks: 1, attackName: "bites", dexSave: 2, machine: true, blurb: "A four-legged patrol robot. Hunts in packs." },
  // SRD Shadow
  { id: "cloaked_drone", name: "Cloaked Drone", xp: 100, ac: 12, hp: 16, toHit: 4, damage: "2d6+2", damageType: "lightning", attacks: 1, attackName: "zaps", dexSave: 2, machine: true, blurb: "A drone with a light-bending skin, almost invisible until it strikes." },
  // SRD Ghoul
  { id: "feral_cyborg", name: "Feral Cyborg", xp: 200, ac: 12, hp: 22, toHit: 4, damage: "2d6+2", damageType: "slashing", attacks: 1, attackName: "claws", dexSave: 2, blurb: "Someone whose implants went bad. Starving, fast, with blade fingers." },
  // SRD Giant Spider
  { id: "crawler_mine", name: "Crawler Mine", xp: 200, ac: 14, hp: 26, toHit: 5, damage: "1d8+3", damageType: "piercing", attacks: 1, attackName: "stabs", dexSave: 3, machine: true, blurb: "A six-legged mine-layer the size of a car." },
  // SRD Bugbear Warrior
  { id: "enforcer", name: "Enforcer", xp: 200, ac: 14, hp: 33, toHit: 4, damage: "2d6+2", damageType: "bludgeoning", attacks: 1, attackName: "smashes", dexSave: 2, blurb: "A huge gang muscle in riot plates, quieter than they look." },
  // SRD Animated Armor
  { id: "empty_exo", name: "Empty Exo", xp: 200, ac: 18, hp: 33, toHit: 4, damage: "1d6+2", damageType: "bludgeoning", attacks: 2, attackName: "strikes", dexSave: 0, machine: true, blurb: "An exoskeleton walking on autopilot with nobody inside." },
  // SRD Bandit Captain
  { id: "gang_boss", name: "Gang Boss", xp: 450, ac: 15, hp: 52, toHit: 5, damage: "1d6+3", damageType: "slashing", attacks: 2, attackName: "slashes", dexSave: 4, blurb: "A veteran crime boss who fights dirty." },
  // SRD Ogre
  { id: "loader_mech", name: "Loader Mech", xp: 450, ac: 11, hp: 68, toHit: 6, damage: "2d8+4", damageType: "bludgeoning", attacks: 1, attackName: "crushes", dexSave: -1, machine: true, blurb: "A hijacked cargo loader, three metres of hydraulics and bad intentions." },
  // SRD Wight
  { id: "peacekeeper", name: "Peacekeeper", xp: 700, ac: 14, hp: 82, toHit: 4, damage: "1d8+2", damageType: "lightning", attacks: 2, attackName: "strikes", dexSave: 2, machine: true, blurb: "A military android commander: cold, clever, and built to win." },
];

export function getMonster(id: string): Monster | undefined {
  return MONSTERS.find((m) => m.id === id);
}

/**
 * Most XP a fight may be worth per level-3 character: the SRD 5.2 "High"
 * difficulty budget for level 3 (400 XP each). TODO(rules-check).
 */
export const XP_BUDGET_PER_PC = 400;
