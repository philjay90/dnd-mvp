/**
 * Live ambient music, written in code with the Web Audio API.
 *
 * The sound: slow swelling chords (detuned saw pads through a soft filter),
 * echoing guitar-like notes and volume swells, a low drone, all sent into a
 * long, dark reverb. Each theme is a chord progression, a scale for the
 * melody notes and a few settings. Notes are picked as the music plays, so
 * it never loops and there is nothing to download.
 *
 * Works on any BaseAudioContext, so the same code can record samples with an
 * OfflineAudioContext.
 */
import type { MusicTheme } from "@/engine/music";

export interface ThemeSpec {
  /** Seconds per chord. */
  bar: number;
  /** Chords as MIDI notes, played in order. */
  chords: number[][];
  /** Notes the "guitar" picks from. */
  scale: number[];
  /** Pad filter cutoff (Hz) at the quiet and full ends of a build. */
  cutoff: [number, number];
  /** Guitar notes per chord, quiet to full. */
  notes: [number, number];
  /** Echo time in seconds. */
  echo: number;
  /** Bars in one slow build (quiet, swell, back down). */
  phrase: number;
  pad: number;
  guitar: number;
  drone: number;
  /** Filtered wind noise level (0 = none). */
  wind?: number;
  /** Fight drive: soft kick on each beat and a low pulsing note. */
  pulse?: { beats: number; level: number };
}

export const THEMES: Record<MusicTheme, ThemeSpec> = {
  // Bars and public places: D major, warm and hopeful, slow.
  public: {
    bar: 6.4,
    chords: [
      [50, 57, 64, 66, 69], // D add9
      [47, 54, 62, 64, 66], // Bm add11
      [43, 55, 59, 62, 69], // G maj7 add9
      [45, 52, 57, 62, 64], // A sus4 add9
    ],
    scale: [62, 64, 66, 69, 71, 74, 76, 78, 81],
    cutoff: [700, 2200],
    notes: [2, 6],
    echo: 0.6,
    phrase: 8,
    pad: 0.05,
    guitar: 0.16,
    drone: 0.07,
  },
  // Underground: C minor, low and dark, sparse, a draught of wind. Not horror.
  underground: {
    bar: 8,
    chords: [
      [36, 48, 55, 62, 63], // C minor add9
      [32, 44, 51, 55, 60], // Ab maj7
      [41, 48, 53, 56, 63], // F minor 7
      [43, 50, 55, 60, 62], // G sus4
    ],
    scale: [60, 62, 63, 67, 70, 72, 74, 75],
    cutoff: [380, 1100],
    notes: [1, 3],
    echo: 0.9,
    phrase: 8,
    pad: 0.06,
    guitar: 0.12,
    drone: 0.1,
    wind: 0.05,
  },
  // Fights: A minor, the i-VI-III-VII climb, with a heartbeat pulse.
  fight: {
    bar: 2.4, // 100 bpm, 4 beats
    chords: [
      [45, 57, 64, 67, 72], // A minor
      [41, 53, 60, 64, 69], // F
      [48, 55, 64, 67, 72], // C
      [43, 55, 62, 67, 71], // G
    ],
    scale: [69, 72, 74, 76, 79, 81, 84],
    cutoff: [1100, 3200],
    notes: [4, 8],
    echo: 0.45, // dotted eighth at 100 bpm
    phrase: 8,
    pad: 0.045,
    guitar: 0.15,
    drone: 0.06,
    pulse: { beats: 4, level: 0.5 },
  },
};

const hz = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);

/** Small seeded random numbers, so recordings come out the same each time. */
function rng(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Shared effects: a long reverb, everything lands here. */
export interface Fx {
  ctx: BaseAudioContext;
  dry: AudioNode;
  reverb: AudioNode;
}

export function createFx(ctx: BaseAudioContext, out: AudioNode): Fx {
  const reverb = ctx.createConvolver();
  reverb.buffer = impulse(ctx, 7, 2.6);
  const wet = ctx.createGain();
  wet.gain.value = 0.9;
  // Roll the very top off the reverb so it sounds warm, not hissy.
  const tone = ctx.createBiquadFilter();
  tone.type = "lowpass";
  tone.frequency.value = 5200;
  reverb.connect(tone).connect(wet).connect(out);
  const dry = ctx.createGain();
  dry.gain.value = 0.35;
  dry.connect(out);
  return { ctx, dry, reverb };
}

/** A big hall: stereo noise that dies away, darker as it fades. */
function impulse(ctx: BaseAudioContext, seconds: number, decay: number): AudioBuffer {
  const rate = ctx.sampleRate;
  const len = Math.floor(seconds * rate);
  const buf = ctx.createBuffer(2, len, rate);
  const r = rng(7);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < len; i++) {
      const t = i / len;
      // More smoothing later on = high frequencies die first.
      const k = 0.55 + 0.4 * t;
      lp = lp * k + (r() * 2 - 1) * (1 - k);
      const pre = Math.min(1, i / (rate * 0.03)); // short fade in, a little pre-delay feel
      d[i] = lp * pre * Math.pow(1 - t, decay) * 2.2;
    }
  }
  return buf;
}

/** One theme playing. Call scheduleUntil() ahead of time; stop() fades it out. */
export class AmbientTheme {
  private bus: GainNode;
  private echoIn: GainNode;
  private nextBar = 0;
  private barIndex = 0;
  private stopped = false;
  private rand: () => number;
  private windSrc?: AudioBufferSourceNode;

  constructor(
    private fx: Fx,
    private spec: ThemeSpec,
    seed = 1,
  ) {
    const ctx = fx.ctx;
    this.rand = rng(seed);
    this.bus = ctx.createGain();
    this.bus.gain.value = 0;
    const toVerb = ctx.createGain();
    toVerb.gain.value = 0.8;
    this.bus.connect(fx.dry);
    this.bus.connect(toVerb).connect(fx.reverb);

    // Echo for the guitar: feedback delay, each repeat a little darker.
    this.echoIn = ctx.createGain();
    const delay = ctx.createDelay(2);
    delay.delayTime.value = spec.echo;
    const fb = ctx.createGain();
    fb.gain.value = 0.48;
    const dark = ctx.createBiquadFilter();
    dark.type = "lowpass";
    dark.frequency.value = 2600;
    this.echoIn.connect(this.bus);
    this.echoIn.connect(delay);
    delay.connect(dark).connect(fb).connect(delay);
    const echoOut = ctx.createGain();
    echoOut.gain.value = 0.7;
    dark.connect(echoOut).connect(this.bus);
  }

  start(at: number, fade = 3) {
    this.nextBar = at;
    this.bus.gain.setValueAtTime(0, at);
    this.bus.gain.linearRampToValueAtTime(1, at + fade);
    if (this.spec.wind) this.startWind(at);
  }

  stop(at: number, fade = 3) {
    this.stopped = true;
    const g = this.bus.gain;
    g.cancelScheduledValues(at);
    g.setValueAtTime(g.value, at);
    g.linearRampToValueAtTime(0, at + fade);
    this.windSrc?.stop(at + fade + 0.1);
  }

  /** Disconnect once a stopped theme has faded and its tails have died. */
  dispose() {
    this.bus.disconnect();
    this.echoIn.disconnect();
  }

  /** Schedule every chord that starts before `until`. */
  scheduleUntil(until: number) {
    while (!this.stopped && this.nextBar < until) {
      this.playBar(this.nextBar, this.barIndex);
      this.nextBar += this.spec.bar;
      this.barIndex++;
    }
  }

  /** 0 (quiet) to 1 (full): a slow rise and fall over each phrase. */
  private intensity(bar: number) {
    const p = (bar % this.spec.phrase) / this.spec.phrase;
    return 0.5 - 0.5 * Math.cos(p * 2 * Math.PI);
  }

  private playBar(t: number, i: number) {
    const s = this.spec;
    const chord = s.chords[i % s.chords.length];
    const lift = this.intensity(i);
    const cutoff = s.cutoff[0] + (s.cutoff[1] - s.cutoff[0]) * lift;
    const len = s.bar;

    // Pads: swell in, hold, and overlap into the next chord.
    for (const n of chord.slice(1)) this.pad(n, t, len, cutoff, s.pad * (0.8 + 0.4 * lift));
    this.drone(chord[0] - 12, t, len, s.drone);

    // Guitar: picked notes on an eighth-note grid, plus the odd slow swell.
    const eighth = len / 8;
    const count = Math.round(s.notes[0] + (s.notes[1] - s.notes[0]) * lift);
    const used = new Set<number>();
    for (let k = 0; k < count; k++) {
      let slot = Math.floor(this.rand() * 8);
      while (used.has(slot) && used.size < 8) slot = (slot + 1) % 8;
      used.add(slot);
      const note = this.pickNote(chord);
      const swell = this.rand() < 0.22;
      this.guitar(note, t + slot * eighth + this.rand() * 0.02, s.guitar * (0.6 + 0.5 * this.rand()), swell);
    }

    if (s.pulse) this.pulse(t, chord[0], lift);
  }

  /** Mostly chord tones from the scale, so it always sounds right. */
  private pickNote(chord: number[]) {
    const pcs = new Set(chord.map((n) => n % 12));
    const tones = this.spec.scale.filter((n) => pcs.has(n % 12));
    const pool = this.rand() < 0.7 && tones.length ? tones : this.spec.scale;
    return pool[Math.floor(this.rand() * pool.length)];
  }

  private pad(note: number, t: number, len: number, cutoff: number, level: number) {
    const ctx = this.fx.ctx;
    const f = ctx.createBiquadFilter();
    f.type = "lowpass";
    f.Q.value = 0.6;
    f.frequency.setValueAtTime(cutoff * 0.6, t);
    f.frequency.linearRampToValueAtTime(cutoff, t + len * 0.6);
    const g = ctx.createGain();
    const attack = Math.min(2.5, len * 0.45);
    const release = Math.min(4, len * 0.8);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(level, t + attack);
    g.gain.setValueAtTime(level, t + len);
    g.gain.linearRampToValueAtTime(0, t + len + release);
    f.connect(g).connect(this.bus);
    const end = t + len + release + 0.1;
    for (const cents of [-7, 6]) {
      const o = ctx.createOscillator();
      o.type = "sawtooth";
      o.frequency.value = hz(note);
      o.detune.value = cents;
      o.connect(f);
      o.start(t);
      o.stop(end);
    }
  }

  private drone(note: number, t: number, len: number, level: number) {
    const ctx = this.fx.ctx;
    const o = ctx.createOscillator();
    o.type = "sine";
    o.frequency.value = hz(note);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(level, t + Math.min(2, len / 2));
    g.gain.setValueAtTime(level, t + len);
    g.gain.linearRampToValueAtTime(0, t + len + 2);
    o.connect(g).connect(this.bus);
    o.start(t);
    o.stop(t + len + 2.1);
  }

  /** A clean electric guitar-ish note: soft triangle, a bell-like overtone, into the echo. */
  private guitar(note: number, t: number, level: number, swell: boolean) {
    const ctx = this.fx.ctx;
    const g = ctx.createGain();
    const attack = swell ? 0.9 : 0.006;
    const decay = swell ? 3.5 : 2.6;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(level, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
    const f = ctx.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.setValueAtTime(swell ? 1800 : 3400, t);
    f.frequency.exponentialRampToValueAtTime(900, t + attack + decay);
    g.connect(f).connect(this.echoIn);
    const end = t + attack + decay + 0.05;
    const a = ctx.createOscillator();
    a.type = "triangle";
    a.frequency.value = hz(note);
    a.connect(g);
    const b = ctx.createOscillator();
    b.type = "sine";
    b.frequency.value = hz(note + 12);
    const bg = ctx.createGain();
    bg.gain.value = 0.25;
    b.connect(bg).connect(g);
    for (const o of [a, b]) {
      o.start(t);
      o.stop(end);
    }
  }

  /** Fights: a soft low kick on each beat and a pulsing root on eighths. */
  private pulse(t: number, root: number, lift: number) {
    const ctx = this.fx.ctx;
    const { beats, level } = this.spec.pulse!;
    const beat = this.spec.bar / beats;
    for (let b = 0; b < beats; b++) {
      const at = t + b * beat;
      const o = ctx.createOscillator();
      o.type = "sine";
      o.frequency.setValueAtTime(110, at);
      o.frequency.exponentialRampToValueAtTime(42, at + 0.25);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, at);
      g.gain.linearRampToValueAtTime(level * (b === 0 ? 1 : 0.7), at + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, at + 0.45);
      o.connect(g).connect(this.fx.dry);
      o.start(at);
      o.stop(at + 0.5);
    }
    // Low eighth-note pulse on the chord root, brighter as the build rises.
    for (let e = 0; e < beats * 2; e++) {
      const at = t + e * (beat / 2);
      const o = ctx.createOscillator();
      o.type = "sawtooth";
      o.frequency.value = hz(root);
      const f = ctx.createBiquadFilter();
      f.type = "lowpass";
      f.frequency.setValueAtTime(300 + 700 * lift, at);
      f.frequency.exponentialRampToValueAtTime(140, at + beat / 2);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, at);
      g.gain.linearRampToValueAtTime(0.07 * (e % 2 ? 0.7 : 1), at + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, at + beat / 2);
      o.connect(f).connect(g).connect(this.bus);
      o.start(at);
      o.stop(at + beat / 2 + 0.02);
    }
  }

  private startWind(at: number) {
    const ctx = this.fx.ctx;
    const len = ctx.sampleRate * 4;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    const r = rng(3);
    for (let i = 0; i < len; i++) d[i] = r() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = "bandpass";
    f.frequency.value = 420;
    f.Q.value = 1.2;
    // Slow wobble of the wind's pitch.
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.05;
    const depth = ctx.createGain();
    depth.gain.value = 200;
    lfo.connect(depth).connect(f.frequency);
    const g = ctx.createGain();
    g.gain.value = this.spec.wind!;
    src.connect(f).connect(g).connect(this.bus);
    src.start(at);
    lfo.start(at);
    this.windSrc = src;
    src.onended = () => lfo.stop();
  }
}
