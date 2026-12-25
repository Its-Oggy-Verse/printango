/**
 * Procedural Web Audio sound effects for the Snowflake → Paper → Logo Morph intro.
 * Everything is synthesized (no audio files), so each sound is tuned to its exact visual beat.
 * Respects the shared audioEngine mute toggle.
 */
import { audioEngine } from './audioEngine';

type Ctx = AudioContext;

let ctx: Ctx | null = null;
let master: GainNode | null = null;
let noiseBuffer: AudioBuffer | null = null;

function getCtx(): Ctx | null {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  return ctx;
}

function getMaster(c: Ctx): GainNode {
  if (!master) {
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.knee.value = 12;
    comp.ratio.value = 4;
    comp.attack.value = 0.003;
    comp.release.value = 0.2;
    master = c.createGain();
    master.gain.value = 0.85;
    master.connect(comp);
    comp.connect(c.destination);
  }
  return master;
}

function getNoise(c: Ctx): AudioBuffer {
  if (!noiseBuffer) {
    const len = Math.floor(c.sampleRate * 1.5);
    noiseBuffer = c.createBuffer(1, len, c.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  }
  return noiseBuffer;
}

/** Returns a running context + output node, or null if muted / not yet unlocked by a user gesture. */
function ready(): { c: Ctx; out: GainNode; t: number } | null {
  if (audioEngine.isMuted()) return null;
  const c = getCtx();
  if (!c || c.state !== 'running') return null;
  return { c, out: getMaster(c), t: c.currentTime + 0.01 };
}

/** True when the browser has allowed Web Audio playback. */
export function isIntroSfxRunning(): boolean {
  return Boolean(ctx && ctx.state === 'running');
}

/** Call on any user gesture (and at intro mount) so sounds can play. */
export function unlockIntroSfx(): Promise<boolean> {
  const c = getCtx();
  if (!c) return Promise.resolve(false);

  // Play a 1-sample silent buffer synchronously inside the gesture handler
  // so iOS Safari and mobile Chrome reliably unlock Web Audio on the first tap.
  try {
    const b = c.createBuffer(1, 1, 22050);
    const s = c.createBufferSource();
    s.buffer = b;
    s.connect(c.destination);
    s.start(0);
  } catch {
    // Ignore if blocked prior to gesture
  }

  if (c.state === 'running') return Promise.resolve(true);
  return c
    .resume()
    .then(() => c.state === 'running')
    .catch(() => false);
}

/** Instantly silence everything (used by Skip). */
export function stopIntroSfx(): void {
  if (!ctx || !master) return;
  const g = master;
  const now = ctx.currentTime;
  g.gain.cancelScheduledValues(now);
  g.gain.setValueAtTime(g.gain.value, now);
  g.gain.linearRampToValueAtTime(0, now + 0.06);
  window.setTimeout(() => g.disconnect(), 120);
  master = null;
}

// ---------- building blocks ----------

function tone(
  c: Ctx,
  out: AudioNode,
  t: number,
  opts: { freq: number; to?: number; type?: OscillatorType; dur: number; vol: number; attack?: number; glide?: number }
) {
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = opts.type ?? 'sine';
  o.frequency.setValueAtTime(opts.freq, t);
  if (opts.to) o.frequency.exponentialRampToValueAtTime(opts.to, t + (opts.glide ?? opts.dur));
  const a = opts.attack ?? 0.005;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(opts.vol, t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + opts.dur);
  o.connect(g);
  g.connect(out);
  o.start(t);
  o.stop(t + opts.dur + 0.05);
}

function noise(
  c: Ctx,
  out: AudioNode,
  t: number,
  opts: {
    dur: number;
    vol: number;
    type?: BiquadFilterType;
    from: number;
    to?: number;
    q?: number;
    attack?: number;
  }
) {
  const src = c.createBufferSource();
  src.buffer = getNoise(c);
  const f = c.createBiquadFilter();
  f.type = opts.type ?? 'bandpass';
  f.Q.value = opts.q ?? 1.2;
  f.frequency.setValueAtTime(opts.from, t);
  if (opts.to) f.frequency.exponentialRampToValueAtTime(opts.to, t + opts.dur);
  const g = c.createGain();
  const a = opts.attack ?? opts.dur * 0.35;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(opts.vol, t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + opts.dur);
  src.connect(f);
  f.connect(g);
  g.connect(out);
  src.start(t, Math.random() * 0.5);
  src.stop(t + opts.dur + 0.05);
}

/** Glassy bell: fundamental + inharmonic partials with a long airy tail. */
function bell(c: Ctx, out: AudioNode, t: number, freq: number, vol: number, dur = 1.1) {
  tone(c, out, t, { freq, dur, vol, attack: 0.003 });
  tone(c, out, t, { freq: freq * 2.76, dur: dur * 0.55, vol: vol * 0.35, attack: 0.002 });
  tone(c, out, t, { freq: freq * 5.4, dur: dur * 0.3, vol: vol * 0.15, attack: 0.002 });
}

// ---------- intro cues ----------

/** 0.00s — Snowflake spins in: sparkling ascending ice-chime arpeggio + airy frost breath. */
export function sfxSnowflakeChime() {
  const r = ready();
  if (!r) return;
  const { c, out, t } = r;
  const notes = [1318.5, 1661.2, 1975.5, 2637.0]; // E6 G#6 B6 E7
  notes.forEach((n, i) => bell(c, out, t + i * 0.07, n, 0.11 - i * 0.012, 1.2));
  noise(c, out, t, { dur: 0.9, vol: 0.05, type: 'highpass', from: 5000, q: 0.7, attack: 0.3 });
}

/** 0.16s — Frost ripple rings expand: soft rising icy whoosh. */
export function sfxFrostRipple() {
  const r = ready();
  if (!r) return;
  const { c, out, t } = r;
  noise(c, out, t, { dur: 0.6, vol: 0.09, from: 900, to: 6500, q: 2.2 });
  tone(c, out, t, { freq: 520, to: 1040, type: 'triangle', dur: 0.5, vol: 0.025, attack: 0.15 });
}

/** 0.72s — Snowflake collapses & morphs: quick downward magic swish. */
export function sfxMorphSwish() {
  const r = ready();
  if (!r) return;
  const { c, out, t } = r;
  noise(c, out, t, { dur: 0.32, vol: 0.12, from: 7000, to: 1200, q: 1.6, attack: 0.08 });
  tone(c, out, t, { freq: 1800, to: 600, type: 'sine', dur: 0.28, vol: 0.04 });
}

/** 0.84s — Paper sheet pops in: crisp paper flick/rustle. */
export function sfxPaperFlick() {
  const r = ready();
  if (!r) return;
  const { c, out, t } = r;
  noise(c, out, t, { dur: 0.09, vol: 0.2, type: 'highpass', from: 2500, attack: 0.005 });
  noise(c, out, t + 0.07, { dur: 0.16, vol: 0.12, from: 3800, to: 2200, q: 0.9, attack: 0.01 });
  tone(c, out, t, { freq: 180, to: 110, dur: 0.12, vol: 0.06 }); // tiny body thump
}

/** 1.00s — Cyan print scanline: soft electronic scanner sweep. */
export function sfxScanline() {
  const r = ready();
  if (!r) return;
  const { c, out, t } = r;
  const o = c.createOscillator();
  const g = c.createGain();
  const lfo = c.createOscillator();
  const lfoGain = c.createGain();
  o.type = 'triangle';
  o.frequency.setValueAtTime(700, t);
  o.frequency.linearRampToValueAtTime(1500, t + 0.44);
  lfo.frequency.value = 28;
  lfoGain.gain.value = 0.012;
  lfo.connect(lfoGain);
  lfoGain.connect(g.gain);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(0.03, t + 0.06);
  g.gain.setValueAtTime(0.03, t + 0.38);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
  o.connect(g);
  g.connect(out);
  o.start(t);
  lfo.start(t);
  o.stop(t + 0.55);
  lfo.stop(t + 0.55);
}

/** 1.04s — Print lines appear: four tiny typewriter-ish ticks. */
export function sfxPrintTicks() {
  const r = ready();
  if (!r) return;
  const { c, out, t } = r;
  for (let i = 0; i < 4; i++) {
    const tt = t + i * 0.06;
    noise(c, out, tt, { dur: 0.03, vol: 0.09, type: 'highpass', from: 4500, attack: 0.002 });
    tone(c, out, tt, { freq: 2400 + i * 180, dur: 0.04, vol: 0.02 });
  }
}

/** 1.54s — Paper stretches wide into the pill: elastic stretch-swoosh. */
export function sfxStretch() {
  const r = ready();
  if (!r) return;
  const { c, out, t } = r;
  noise(c, out, t, { dur: 0.26, vol: 0.1, from: 1500, to: 4500, q: 1.4, attack: 0.1 });
  tone(c, out, t, { freq: 300, to: 640, type: 'sine', dur: 0.22, vol: 0.05, attack: 0.04 });
}

/** 1.66s — Logo pill lands: warm bouncy "bloop" + soft thump + bright bell accent. */
export function sfxLogoPop() {
  const r = ready();
  if (!r) return;
  const { c, out, t } = r;
  tone(c, out, t, { freq: 110, to: 55, dur: 0.35, vol: 0.22, attack: 0.004 }); // thump
  tone(c, out, t, { freq: 260, to: 620, type: 'sine', dur: 0.2, vol: 0.12, glide: 0.08 }); // bloop
  bell(c, out, t + 0.04, 1046.5, 0.08, 1.4); // C6
  bell(c, out, t + 0.04, 1568.0, 0.05, 1.2); // G6
}

/** 1.84s — Penguin emblem pops in: cute high "boop". */
export function sfxPenguinBoop() {
  const r = ready();
  if (!r) return;
  const { c, out, t } = r;
  tone(c, out, t, { freq: 620, to: 1240, type: 'sine', dur: 0.14, vol: 0.09, glide: 0.06 });
  tone(c, out, t + 0.1, { freq: 1240, to: 980, type: 'sine', dur: 0.12, vol: 0.05 });
}

/** 1.98s — Corner sparkles: random high twinkles. */
export function sfxSparkles() {
  const r = ready();
  if (!r) return;
  const { c, out, t } = r;
  const pool = [2093, 2349.3, 2637, 3136, 3520];
  for (let i = 0; i < 5; i++) {
    bell(c, out, t + i * 0.06 + Math.random() * 0.03, pool[Math.floor(Math.random() * pool.length)], 0.035, 0.6);
  }
}

/** 2.04s — Glossy shimmer sweep across the pill: glassy glissando. */
export function sfxShimmer() {
  const r = ready();
  if (!r) return;
  const { c, out, t } = r;
  const steps = [1760, 1975.5, 2217.5, 2637, 2960, 3520];
  steps.forEach((f, i) => tone(c, out, t + i * 0.08, { freq: f, dur: 0.45, vol: 0.022, attack: 0.01 }));
  noise(c, out, t, { dur: 0.65, vol: 0.035, type: 'highpass', from: 7000, attack: 0.25 });
}

/** 2.28s — Penguin blinks: tiny soft blip. */
export function sfxBlink() {
  const r = ready();
  if (!r) return;
  const { c, out, t } = r;
  tone(c, out, t, { freq: 1500, to: 1900, dur: 0.06, vol: 0.03 });
}

/** 3.48s — Intro peels upward: smooth airy whoosh. */
export function sfxPeelWhoosh() {
  const r = ready();
  if (!r) return;
  const { c, out, t } = r;
  noise(c, out, t, { dur: 0.7, vol: 0.13, from: 400, to: 3200, q: 0.9, attack: 0.3 });
  noise(c, out, t, { dur: 0.6, vol: 0.04, type: 'highpass', from: 6000, attack: 0.25 });
}
