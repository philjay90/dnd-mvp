/**
 * Background music, shared by every screen in the browser tab.
 *
 * The music is generated live (see ambient.ts): nothing to download, no loop
 * seams. One theme plays at a time and themes crossfade.
 * Sound starts only after the player's first tap (phones, iOS especially,
 * block sound until then). The volume (High/Medium/Low/Off) is remembered
 * on this device.
 */
import type { MusicTheme } from "@/engine/music";
import { AmbientTheme, createFx, THEMES, type Fx } from "./ambient";

export type MusicLevel = "high" | "medium" | "low" | "off";
export const LEVELS: MusicLevel[] = ["high", "medium", "low", "off"];
const GAIN: Record<MusicLevel, number> = { high: 0.9, medium: 0.5, low: 0.22, off: 0 };
const KEY = "music";
const LOOKAHEAD = 3; // seconds of music scheduled ahead
const FADE = 3;

type Listener = (level: MusicLevel) => void;

let ctx: AudioContext | null = null;
let fx: Fx | null = null;
let master: GainNode | null = null;
let wanted: MusicTheme | null = null;
let current: { theme: MusicTheme; player: AmbientTheme } | null = null;
let timer: ReturnType<typeof setInterval> | null = null;
let unlocked = false;
let listening = false;
const listeners = new Set<Listener>();

export function musicLevel(): MusicLevel {
  try {
    const v = localStorage.getItem(KEY);
    if (v === "off") return "off";
    return LEVELS.includes(v as MusicLevel) ? (v as MusicLevel) : "medium";
  } catch {
    return "medium";
  }
}

const musicOn = () => musicLevel() !== "off";

export function onMusicChange(fn: Listener): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export function setMusicLevel(level: MusicLevel) {
  try {
    localStorage.setItem(KEY, level);
  } catch {
    /* private browsing: remember for this visit only */
  }
  listeners.forEach((fn) => fn(level));
  if (level === "off") {
    stopCurrent();
    // Let the fade finish, then let the phone rest.
    setTimeout(() => {
      if (!musicOn()) void ctx?.suspend();
    }, (FADE + 0.5) * 1000);
    return;
  }
  if (ctx && master) {
    const now = ctx.currentTime;
    master.gain.cancelScheduledValues(now);
    master.gain.setValueAtTime(master.gain.value, now);
    master.gain.linearRampToValueAtTime(GAIN[level], now + 0.4);
  }
  unlock(); // the tap on the control itself allows sound
}

/** A screen asks for a theme; it starts once music is on and allowed. */
export function wantTheme(theme: MusicTheme) {
  wanted = theme;
  listen();
  sync();
}

/**
 * Phones only allow sound from inside a tap, and iPhones count the END of a
 * touch (touchend / pointerup / click), not the start. So listen for all of
 * them, and keep listening: iOS can pause audio again (screen lock, a call,
 * switching apps), and the next tap must wake it.
 */
function listen() {
  if (listening || typeof window === "undefined") return;
  listening = true;
  const wake = () => {
    if (!musicOn()) return;
    if (!ctx || ctx.state !== "running") unlock();
  };
  for (const ev of ["pointerup", "touchend", "click", "keydown"]) {
    window.addEventListener(ev, wake, { capture: true, passive: true });
  }
  document.addEventListener("visibilitychange", () => {
    if (!ctx) return;
    if (document.hidden) void ctx.suspend();
    else if (musicOn() && current) void ctx.resume();
  });
}

function unlock() {
  unlocked = true;
  if (!musicOn()) return;
  if (!ctx) {
    // iPhone: play like a game/music app, not as a "notification" sound that
    // the ring/silent switch mutes (Safari 17+; older versions ignore this).
    const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
    if (session) {
      try {
        session.type = "playback";
      } catch {
        /* not supported */
      }
    }
    const AC =
      window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = GAIN[musicLevel()];
    master.connect(ctx.destination);
    fx = createFx(ctx, master);
  }
  void ctx.resume();
  sync();
}

function sync() {
  if (!ctx || !fx || !unlocked || !musicOn() || !wanted) return;
  if (current?.theme === wanted) return;
  stopCurrent();
  const player = new AmbientTheme(fx, THEMES[wanted], Date.now() & 0xffff);
  player.start(ctx.currentTime + 0.1, FADE);
  player.scheduleUntil(ctx.currentTime + LOOKAHEAD);
  current = { theme: wanted, player };
  timer ??= setInterval(() => {
    if (ctx && current) current.player.scheduleUntil(ctx.currentTime + LOOKAHEAD);
  }, 500);
}

function stopCurrent() {
  if (!current || !ctx) return;
  const old = current.player;
  old.stop(ctx.currentTime, FADE);
  current = null;
  // Long enough for the fade, the last notes and the reverb tail.
  setTimeout(() => old.dispose(), (FADE + 16) * 1000);
}
