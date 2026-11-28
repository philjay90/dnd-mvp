/**
 * Background music, shared by every screen in the browser tab.
 *
 * The music is generated live (see ambient.ts): nothing to download, no loop
 * seams. One theme plays at a time and themes crossfade.
 * Sound starts only after the player's first tap (phones, iOS especially,
 * block sound until then). The on/off choice is remembered on this device.
 */
import type { MusicTheme } from "@/engine/music";
import { AmbientTheme, createFx, THEMES, type Fx } from "./ambient";

const VOLUME = 0.8;
const KEY = "music";
const LOOKAHEAD = 3; // seconds of music scheduled ahead
const FADE = 3;

type Listener = (on: boolean) => void;

let ctx: AudioContext | null = null;
let fx: Fx | null = null;
let master: GainNode | null = null;
let wanted: MusicTheme | null = null;
let current: { theme: MusicTheme; player: AmbientTheme } | null = null;
let timer: ReturnType<typeof setInterval> | null = null;
let unlocked = false;
let listening = false;
const listeners = new Set<Listener>();

export function musicOn(): boolean {
  try {
    return localStorage.getItem(KEY) !== "off";
  } catch {
    return true;
  }
}

export function onMusicChange(fn: Listener): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export function setMusicOn(on: boolean) {
  try {
    localStorage.setItem(KEY, on ? "on" : "off");
  } catch {
    /* private browsing: remember for this visit only */
  }
  listeners.forEach((fn) => fn(on));
  if (on) unlock(); // the toggle tap itself allows sound
  else {
    stopCurrent();
    // Let the fade finish, then let the phone rest.
    setTimeout(() => {
      if (!musicOn()) void ctx?.suspend();
    }, (FADE + 0.5) * 1000);
  }
}

/** A screen asks for a theme; it starts once music is on and allowed. */
export function wantTheme(theme: MusicTheme) {
  wanted = theme;
  listen();
  sync();
}

function listen() {
  if (listening || typeof window === "undefined") return;
  listening = true;
  const go = () => {
    window.removeEventListener("pointerdown", go, true);
    window.removeEventListener("keydown", go, true);
    unlock();
  };
  window.addEventListener("pointerdown", go, true);
  window.addEventListener("keydown", go, true);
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
    const AC =
      window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = VOLUME;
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
