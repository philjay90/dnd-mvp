/**
 * Seeded dice. Every roll in the game goes through here so that a turn can be
 * replayed exactly from its seed (useful for debugging and for fairness: the
 * AI never rolls dice, the engine does).
 */

/** mulberry32: a small, fast, well-known 32-bit seeded random generator. */
export function makeRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Turn any string (e.g. "game-id:turn-3") into a 32-bit seed. */
export function seedFrom(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export type Rng = () => number;

export function rollDie(rng: Rng, sides: number): number {
  return 1 + Math.floor(rng() * sides);
}

export interface RollResult {
  expr: string;
  rolls: number[];
  modifier: number;
  total: number;
}

/** Roll an expression like "2d6+3", "1d20-1" or "d8". */
export function roll(rng: Rng, expr: string): RollResult {
  const m = /^\s*(\d*)d(\d+)\s*([+-]\s*\d+)?\s*$/i.exec(expr);
  if (!m) throw new Error(`Bad dice expression: ${expr}`);
  const count = m[1] ? parseInt(m[1], 10) : 1;
  const sides = parseInt(m[2], 10);
  const modifier = m[3] ? parseInt(m[3].replace(/\s/g, ""), 10) : 0;
  if (count < 1 || count > 100 || sides < 2 || sides > 1000) {
    throw new Error(`Dice expression out of range: ${expr}`);
  }
  const rolls = Array.from({ length: count }, () => rollDie(rng, sides));
  return { expr, rolls, modifier, total: rolls.reduce((a, b) => a + b, 0) + modifier };
}

/** d20 with advantage / disadvantage. */
export function rollD20(
  rng: Rng,
  mode: "normal" | "advantage" | "disadvantage" = "normal",
): { rolls: number[]; kept: number } {
  const a = rollDie(rng, 20);
  if (mode === "normal") return { rolls: [a], kept: a };
  const b = rollDie(rng, 20);
  return { rolls: [a, b], kept: mode === "advantage" ? Math.max(a, b) : Math.min(a, b) };
}
