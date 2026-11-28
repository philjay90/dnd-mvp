"use client";

import { useEffect, useState } from "react";
import type { MusicTheme } from "@/engine/music";
import { LEVELS, musicLevel, onMusicChange, setMusicLevel, wantTheme, type MusicLevel } from "@/lib/music-player";

/** Tells the shared player which theme this screen wants. Renders nothing. */
export function MusicCue({ theme }: { theme: MusicTheme }) {
  useEffect(() => wantTheme(theme), [theme]);
  return null;
}

const LABEL: Record<MusicLevel, string> = { high: "H", medium: "M", low: "L", off: "Off" };
const NAME: Record<MusicLevel, string> = { high: "High", medium: "Medium", low: "Low", off: "Off" };

/** Music volume row for the global menu: High / Medium / Low / Off. */
export function MusicVolume() {
  const [level, setLevel] = useState<MusicLevel | null>(null);
  useEffect(() => {
    setLevel(musicLevel());
    return onMusicChange(setLevel);
  }, []);
  return (
    <div className="gmenu-music" role="group" aria-label="Music volume">
      <span>Music</span>
      {LEVELS.map((l) => (
        <button
          key={l}
          type="button"
          aria-label={`Music ${NAME[l]}`}
          aria-pressed={level === l}
          className={level === l ? "on" : undefined}
          onClick={() => setMusicLevel(l)}
        >
          {LABEL[l]}
        </button>
      ))}
    </div>
  );
}
