import type { Scene } from "./adventure";

/** The three background themes. Files live in public/music/<theme>.m4a. */
export type MusicTheme = "public" | "underground" | "fight";

/** Words in a scene's title, lighting or picture note that mean "below ground". */
const UNDERGROUND =
  /\b(underground|under ?ground|basement|cellar|cave|cavern|caves|tunnels?|sewers?|bunker|vault|crypt|mine|mineshaft|catacombs?|undercroft|no sky|below decks?|inside (a|the) (boat )?hull|engine room|bilge|hold|crawlspace|pit|lair)\b/i;

/** Bars are always public places, even the one inside a sunken sub's hull. */
const BAR = /\b(bar|tavern|pub|saloon|cantina|low tide)\b/i;

/**
 * Which theme a scene plays. Fights always get the fight theme; a scene can
 * name its own `music`; otherwise we look for underground words in its notes.
 */
export function sceneMusic(scene: Pick<Scene, "title" | "lighting" | "imagePrompt" | "fight"> & { music?: MusicTheme }): MusicTheme {
  if (scene.fight) return "fight";
  if (scene.music) return scene.music;
  const notes = [scene.title, scene.lighting, scene.imagePrompt].filter(Boolean).join(" ");
  if (BAR.test(notes)) return "public";
  return UNDERGROUND.test(notes) ? "underground" : "public";
}
