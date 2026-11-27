/**
 * Monsters the game can use, from the SRD 5.2.1 (CC-BY-4.0) creature list,
 * trimmed to what a level-3 party can face. Adventures (hand-written or AI)
 * may only use these ids; they can rename them ("Drowned Priest" using the
 * Cultist stats) but never change the numbers. That keeps every fight balanced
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
  /** Dexterity saving throw bonus (for Burning Hands etc.). */
  dexSave: number;
  undead?: boolean;
  /** One line for the fight screen. */
  blurb: string;
}

export const MONSTERS: Monster[] = [
  { id: "giant_rat", name: "Giant Rat", xp: 25, ac: 13, hp: 7, toHit: 5, damage: "1d4+3", damageType: "piercing", attacks: 1, attackName: "bites", dexSave: 3, blurb: "Dog-sized, filthy, fast." },
  { id: "bandit", name: "Bandit", xp: 25, ac: 12, hp: 11, toHit: 3, damage: "1d6+1", damageType: "slashing", attacks: 1, attackName: "slashes", dexSave: 1, blurb: "A cutthroat with a scimitar." },
  { id: "cultist", name: "Cultist", xp: 25, ac: 12, hp: 9, toHit: 3, damage: "1d6+1", damageType: "slashing", attacks: 1, attackName: "stabs", dexSave: 1, blurb: "Robed, fanatical, poorly trained." },
  { id: "goblin_warrior", name: "Goblin Warrior", xp: 50, ac: 15, hp: 10, toHit: 4, damage: "1d6+2", damageType: "slashing", attacks: 1, attackName: "slashes", dexSave: 2, blurb: "Small, vicious and hard to pin down." },
  { id: "skeleton", name: "Skeleton", xp: 50, ac: 14, hp: 13, toHit: 5, damage: "1d6+3", damageType: "piercing", attacks: 1, attackName: "stabs", dexSave: 3, undead: true, blurb: "Rattling bones with a rusty blade." },
  { id: "zombie", name: "Zombie", xp: 50, ac: 8, hp: 15, toHit: 3, damage: "1d8+1", damageType: "bludgeoning", attacks: 1, attackName: "slams", dexSave: -2, undead: true, blurb: "Slow, rotting, hard to put down." },
  { id: "wolf", name: "Wolf", xp: 50, ac: 12, hp: 11, toHit: 4, damage: "2d4+2", damageType: "piercing", attacks: 1, attackName: "bites", dexSave: 2, blurb: "Hunts in packs." },
  { id: "shadow", name: "Shadow", xp: 100, ac: 12, hp: 16, toHit: 4, damage: "2d6+2", damageType: "necrotic", attacks: 1, attackName: "drains", dexSave: 2, undead: true, blurb: "A living darkness that saps strength." },
  { id: "ghoul", name: "Ghoul", xp: 200, ac: 12, hp: 22, toHit: 4, damage: "2d6+2", damageType: "slashing", attacks: 1, attackName: "claws", dexSave: 2, undead: true, blurb: "A starving corpse with long claws." },
  { id: "giant_spider", name: "Giant Spider", xp: 200, ac: 14, hp: 26, toHit: 5, damage: "1d8+3", damageType: "piercing", attacks: 1, attackName: "bites", dexSave: 3, blurb: "Horse-sized and venomous." },
  { id: "bugbear_warrior", name: "Bugbear Warrior", xp: 200, ac: 14, hp: 33, toHit: 4, damage: "2d6+2", damageType: "piercing", attacks: 1, attackName: "smashes", dexSave: 2, blurb: "Huge, hairy, quieter than it looks." },
  { id: "animated_armor", name: "Animated Armor", xp: 200, ac: 18, hp: 33, toHit: 4, damage: "1d6+2", damageType: "bludgeoning", attacks: 2, attackName: "strikes", dexSave: 0, blurb: "An empty suit of plate that moves on its own." },
  { id: "bandit_captain", name: "Bandit Captain", xp: 450, ac: 15, hp: 52, toHit: 5, damage: "1d6+3", damageType: "slashing", attacks: 2, attackName: "slashes", dexSave: 4, blurb: "A veteran outlaw who fights dirty." },
  { id: "ogre", name: "Ogre", xp: 450, ac: 11, hp: 68, toHit: 6, damage: "2d8+4", damageType: "bludgeoning", attacks: 1, attackName: "clubs", dexSave: -1, blurb: "Ten feet of hunger and bad temper." },
  { id: "wight", name: "Wight", xp: 700, ac: 14, hp: 82, toHit: 4, damage: "1d8+2", damageType: "necrotic", attacks: 2, attackName: "drains", dexSave: 2, undead: true, blurb: "A cold, clever undead that hates the living." },
];

export function getMonster(id: string): Monster | undefined {
  return MONSTERS.find((m) => m.id === id);
}

/**
 * Most XP a fight may be worth per level-3 character: the SRD 5.2 "High"
 * difficulty budget for level 3 (400 XP each). TODO(rules-check).
 */
export const XP_BUDGET_PER_PC = 400;
