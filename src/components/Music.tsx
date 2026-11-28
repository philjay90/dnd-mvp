"use client";

import { useEffect, useState } from "react";
import type { MusicTheme } from "@/engine/music";
import { musicOn, onMusicChange, setMusicOn, wantTheme } from "@/lib/music-player";

/** Tells the shared player which theme this screen wants. Renders nothing. */
export function MusicCue({ theme }: { theme: MusicTheme }) {
  useEffect(() => wantTheme(theme), [theme]);
  return null;
}

/** "Music: on/off" entry for the global menu. */
export function MusicToggle() {
  const [on, setOn] = useState<boolean | null>(null);
  useEffect(() => {
    setOn(musicOn());
    return onMusicChange(setOn);
  }, []);
  return (
    <button type="button" className="gmenu-music" onClick={() => setMusicOn(!musicOn())} aria-pressed={on ?? undefined}>
      Music: {on === null ? "..." : on ? "ON" : "OFF"}
    </button>
  );
}
