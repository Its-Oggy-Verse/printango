import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUTPUT_DIR = path.resolve(__dirname, '..', 'public', 'audio');

const SAMPLE_RATE = 44100;
const NUM_CHANNELS = 2;
const BITS_PER_SAMPLE = 16;

// Deterministic PRNG (Mulberry32) for reproducible synthesis
function createRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createStereoBuffer(durationSec) {
  const length = Math.ceil(durationSec * SAMPLE_RATE);
  return {
    length,
    left: new Float32Array(length),
    right: new Float32Array(length),
  };
}

// Paul Kellet's pink noise generator
function createPinkNoise(rng) {
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
  return function sample() {
    const white = rng() * 2 - 1;
    b0 = 0.99886 * b0 + white * 0.0555179;
    b1 = 0.99332 * b1 + white * 0.0750759;
    b2 = 0.96900 * b2 + white * 0.1538520;
    b3 = 0.86650 * b3 + white * 0.3104856;
    b4 = 0.55000 * b4 + white * 0.5329522;
    b5 = -0.7616 * b5 - white * 0.0168980;
    const out = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
    b6 = white * 0.115926;
    return out;
  };
}

// Biquad filter (Audio EQ Cookbook)
function createBiquad(type, freq, q = 0.707) {
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  let b0 = 1, b1 = 0, b2 = 0, a1 = 0, a2 = 0;

  function setParams(f, qVal) {
    const clampedF = Math.max(20, Math.min(SAMPLE_RATE * 0.45, f));
    const w0 = (2 * Math.PI * clampedF) / SAMPLE_RATE;
    const cosW0 = Math.cos(w0);
    const alpha = Math.sin(w0) / (2 * Math.max(0.1, qVal));

    let a0 = 1;
    if (type === 'lowpass') {
      b0 = (1 - cosW0) / 2;
      b1 = 1 - cosW0;
      b2 = (1 - cosW0) / 2;
      a0 = 1 + alpha;
      a1 = -2 * cosW0;
      a2 = 1 - alpha;
    } else if (type === 'highpass') {
      b0 = (1 + cosW0) / 2;
      b1 = -(1 + cosW0);
      b2 = (1 + cosW0) / 2;
      a0 = 1 + alpha;
      a1 = -2 * cosW0;
      a2 = 1 - alpha;
    } else if (type === 'bandpass') {
      b0 = alpha;
      b1 = 0;
      b2 = -alpha;
      a0 = 1 + alpha;
      a1 = -2 * cosW0;
      a2 = 1 - alpha;
    }

    b0 /= a0;
    b1 /= a0;
    b2 /= a0;
    a1 /= a0;
    a2 /= a0;
  }

  setParams(freq, q);

  return {
    setFreq(f, qVal = q) {
      setParams(f, qVal);
    },
    process(x) {
      const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
      x2 = x1;
      x1 = x;
      y2 = y1;
      y1 = y;
      return y;
    },
  };
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

// Apply soft-knee saturation and peak normalize to targetPeak (e.g. 0.85)
function finalizeBuffer(buf, targetPeak = 0.85, fadeInSec = 0.01, fadeOutSec = 0.03) {
  const { length, left, right } = buf;
  const fadeInSamples = Math.floor(fadeInSec * SAMPLE_RATE);
  const fadeOutSamples = Math.floor(fadeOutSec * SAMPLE_RATE);

  let maxAbs = 0;
  for (let i = 0; i < length; i++) {
    let l = Math.tanh(left[i] * 0.9);
    let r = Math.tanh(right[i] * 0.9);

    if (i < fadeInSamples && fadeInSamples > 0) {
      const g = 0.5 - 0.5 * Math.cos((Math.PI * i) / fadeInSamples);
      l *= g;
      r *= g;
    }
    if (i >= length - fadeOutSamples && fadeOutSamples > 0) {
      const rem = length - 1 - i;
      const g = 0.5 - 0.5 * Math.cos((Math.PI * rem) / fadeOutSamples);
      l *= g;
      r *= g;
    }

    left[i] = l;
    right[i] = r;
    const m = Math.max(Math.abs(l), Math.abs(r));
    if (m > maxAbs) maxAbs = m;
  }

  if (maxAbs > 1e-6) {
    const scale = targetPeak / maxAbs;
    for (let i = 0; i < length; i++) {
      left[i] *= scale;
      right[i] *= scale;
    }
  }
}

function writeWavFile(filePath, buf) {
  const { length, left, right } = buf;
  const blockAlign = NUM_CHANNELS * (BITS_PER_SAMPLE / 8);
  const byteRate = SAMPLE_RATE * blockAlign;
  const dataSize = length * blockAlign;
  const buffer = Buffer.alloc(44 + dataSize);

  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write('WAVE', 8);

  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16); // PCM chunk size
  buffer.writeUInt16LE(1, 20);  // PCM format
  buffer.writeUInt16LE(NUM_CHANNELS, 22);
  buffer.writeUInt32LE(SAMPLE_RATE, 24);
  buffer.writeUInt32LE(byteRate, 28);
  buffer.writeUInt16LE(blockAlign, 32);
  buffer.writeUInt16LE(BITS_PER_SAMPLE, 34);

  buffer.write('data', 36);
  buffer.writeUInt32LE(dataSize, 40);

  let offset = 44;
  for (let i = 0; i < length; i++) {
    const lSample = clamp(Math.round(left[i] * 32767), -32768, 32767);
    const rSample = clamp(Math.round(right[i] * 32767), -32768, 32767);
    buffer.writeInt16LE(lSample, offset);
    buffer.writeInt16LE(rSample, offset + 2);
    offset += 4;
  }

  fs.writeFileSync(filePath, buffer);
}

function addStereo(buf, i, sample, pan = 0) {
  // pan: -1 (left) to +1 (right)
  const angle = ((clamp(pan, -1, 1) + 1) * Math.PI) / 4;
  buf.left[i] += sample * Math.cos(angle);
  buf.right[i] += sample * Math.sin(angle);
}

// ---------------------------------------------------------------------------
// 1. printer-reveal.wav (~2.0s)
// Subtle dark atmospheric pad swell + soft electronic startup chime
// ---------------------------------------------------------------------------
function synthPrinterReveal() {
  const duration = 2.0;
  const buf = createStereoBuffer(duration);
  const rng = createRng(101);
  const pink = createPinkNoise(rng);
  const airLp = createBiquad('lowpass', 650, 0.7);
  const airHp = createBiquad('highpass', 120, 0.7);

  // Pad voices (D2, A2, D3, E3) with slight L/R detune
  const padFreqs = [73.42, 110.0, 146.83, 164.81];
  const phasesL = padFreqs.map(() => 0);
  const phasesR = padFreqs.map(() => 0);

  // Startup chime: two-note clean electronic chime (A4 -> E5)
  const chime1Start = 0.62;
  const chime2Start = 0.84;
  let c1p1 = 0, c1p2 = 0, c2p1 = 0, c2p2 = 0;

  for (let i = 0; i < buf.length; i++) {
    const t = i / SAMPLE_RATE;

    // Pad envelope: smooth swell peaking around 1.15s
    const padEnv = smoothstep(0.02, 0.95, t) * (1 - smoothstep(1.25, 1.98, t));
    let padL = 0;
    let padR = 0;
    for (let v = 0; v < padFreqs.length; v++) {
      const f = padFreqs[v];
      const detune = 1 + (v % 2 === 0 ? 0.0022 : -0.0022);
      phasesL[v] += (2 * Math.PI * f) / SAMPLE_RATE;
      phasesR[v] += (2 * Math.PI * f * detune) / SAMPLE_RATE;
      const weight = 1 / (1 + v * 0.45);
      padL += (Math.sin(phasesL[v]) + 0.15 * Math.sin(phasesL[v] * 2)) * weight;
      padR += (Math.sin(phasesR[v]) + 0.15 * Math.sin(phasesR[v] * 2)) * weight;
    }

    const air = airLp.process(airHp.process(pink())) * 0.25 * padEnv;
    buf.left[i] += padL * 0.18 * padEnv + air;
    buf.right[i] += padR * 0.18 * padEnv + air;

    // Chime note 1 (A4 = 440Hz)
    if (t >= chime1Start) {
      const dt = t - chime1Start;
      const env = smoothstep(0, 0.012, dt) * Math.exp(-dt * 4.2);
      c1p1 += (2 * Math.PI * 440) / SAMPLE_RATE;
      c1p2 += (2 * Math.PI * 880) / SAMPLE_RATE;
      const chime = (Math.sin(c1p1) + 0.25 * Math.sin(c1p2) * Math.exp(-dt * 7)) * env * 0.22;
      addStereo(buf, i, chime, -0.18);
    }

    // Chime note 2 (E5 = 659.25Hz)
    if (t >= chime2Start) {
      const dt = t - chime2Start;
      const env = smoothstep(0, 0.012, dt) * Math.exp(-dt * 3.4);
      c2p1 += (2 * Math.PI * 659.25) / SAMPLE_RATE;
      c2p2 += (2 * Math.PI * 1318.5) / SAMPLE_RATE;
      const chime = (Math.sin(c2p1) + 0.22 * Math.sin(c2p2) * Math.exp(-dt * 6)) * env * 0.24;
      addStereo(buf, i, chime, 0.18);
    }
  }

  finalizeBuffer(buf, 0.82, 0.02, 0.06);
  return buf;
}

// ---------------------------------------------------------------------------
// 2. paper-insert.wav (~1.4s)
// Realistic paper sliding into input tray + subtle alignment tap
// ---------------------------------------------------------------------------
function synthPaperInsert() {
  const duration = 1.4;
  const buf = createStereoBuffer(duration);
  const rng = createRng(202);
  const pink = createPinkNoise(rng);

  const slideBp = createBiquad('bandpass', 1800, 1.4);
  const crispBp = createBiquad('bandpass', 4600, 2.2);
  const tapBp = createBiquad('bandpass', 2800, 2.5);
  let thudPhase = 0;

  for (let i = 0; i < buf.length; i++) {
    const t = i / SAMPLE_RATE;
    const n = pink();
    const white = rng() * 2 - 1;

    // Paper slide (0.04s -> 1.05s)
    const slideEnv =
      smoothstep(0.04, 0.18, t) *
      (1 - smoothstep(0.82, 1.08, t)) *
      (0.8 + 0.2 * Math.sin(2 * Math.PI * 3.5 * t));

    const sweepFreq = 1400 + 900 * smoothstep(0.05, 0.95, t);
    slideBp.setFreq(sweepFreq, 1.4);

    const friction = slideBp.process(n * 0.9 + white * 0.2) * 1.6;
    const crisp = crispBp.process(white) * 0.45;
    const slideSample = (friction + crisp) * slideEnv * 0.55;
    const pan = -0.15 + 0.3 * smoothstep(0.05, 1.0, t);
    addStereo(buf, i, slideSample, pan);

    // Alignment tap at 1.04s
    const tapTime = 1.04;
    if (t >= tapTime) {
      const dt = t - tapTime;
      const thudEnv = Math.exp(-dt * 42);
      const thudFreq = 145 * Math.exp(-dt * 18) + 55;
      thudPhase += (2 * Math.PI * thudFreq) / SAMPLE_RATE;
      const thud = Math.sin(thudPhase) * thudEnv * 0.35;
      const paperEdge = tapBp.process(white) * Math.exp(-dt * 65) * 0.45;
      addStereo(buf, i, thud + paperEdge, 0.08);
    }
  }

  finalizeBuffer(buf, 0.84, 0.01, 0.04);
  return buf;
}

// ---------------------------------------------------------------------------
// 3. roller-engage.wav (~0.6s)
// Tactile mechanical servo click + rubber roller engagement
// ---------------------------------------------------------------------------
function synthRollerEngage() {
  const duration = 0.6;
  const buf = createStereoBuffer(duration);
  const rng = createRng(303);
  const pink = createPinkNoise(rng);

  const clickBp = createBiquad('bandpass', 2400, 3.0);
  const rubberBp = createBiquad('bandpass', 780, 1.8);
  let thumpPhase = 0;
  let servoPhase = 0;

  for (let i = 0; i < buf.length; i++) {
    const t = i / SAMPLE_RATE;
    const white = rng() * 2 - 1;
    const n = pink();

    // Solenoid / latch click at 0.02s
    if (t >= 0.02) {
      const dt = t - 0.02;
      const clickEnv = Math.exp(-dt * 95);
      const click = clickBp.process(white) * clickEnv * 1.4;

      const thumpEnv = Math.exp(-dt * 38);
      const thumpFreq = 130 * Math.exp(-dt * 24) + 52;
      thumpPhase += (2 * Math.PI * thumpFreq) / SAMPLE_RATE;
      const thump = Math.sin(thumpPhase) * thumpEnv * 0.42;

      addStereo(buf, i, click + thump, -0.05);
    }

    // Rubber roller engagement & short grip spin (0.09s -> 0.56s)
    if (t >= 0.09) {
      const dt = t - 0.09;
      const engageEnv = smoothstep(0.0, 0.04, dt) * (1 - smoothstep(0.28, 0.47, dt));
      const motorFreq = 165 + 45 * smoothstep(0, 0.12, dt);
      servoPhase += (2 * Math.PI * motorFreq) / SAMPLE_RATE;
      const motor = (Math.sin(servoPhase) * 0.6 + Math.sin(servoPhase * 2) * 0.25) * 0.25;
      const rubberGrip = rubberBp.process(n) * 0.9;
      addStereo(buf, i, (motor + rubberGrip) * engageEnv * 0.65, 0.06);
    }
  }

  finalizeBuffer(buf, 0.85, 0.005, 0.03);
  return buf;
}

// ---------------------------------------------------------------------------
// 4. printing-operation.wav (~2.4s)
// Realistic printer stepper motor hum + rhythmic printhead carriage passes + paper-feed texture
// ---------------------------------------------------------------------------
function synthPrintingOperation() {
  const duration = 2.4;
  const buf = createStereoBuffer(duration);
  const rng = createRng(404);
  const pink = createPinkNoise(rng);

  const headBp = createBiquad('bandpass', 3800, 1.8);
  const feedBp = createBiquad('bandpass', 1700, 1.5);
  const motorLp = createBiquad('lowpass', 520, 0.8);

  let motorPhase = 0;
  let carriagePhase = 0;

  const passStarts = [0.12, 0.68, 1.24, 1.80];
  const passDuration = 0.42;

  for (let i = 0; i < buf.length; i++) {
    const t = i / SAMPLE_RATE;
    const white = rng() * 2 - 1;
    const n = pink();

    // Continuous stepper motor hum
    const motorEnv = smoothstep(0.02, 0.14, t) * (1 - smoothstep(2.15, 2.38, t));
    const stepperMod = 1 + 0.15 * Math.sin(2 * Math.PI * 26 * t);
    motorPhase += (2 * Math.PI * 114) / SAMPLE_RATE;
    const motorRaw =
      Math.sin(motorPhase) * 0.5 +
      Math.sin(motorPhase * 2) * 0.28 +
      Math.sin(motorPhase * 3) * 0.12;
    const motorHum = motorLp.process(motorRaw * stepperMod) * motorEnv * 0.24;
    buf.left[i] += motorHum;
    buf.right[i] += motorHum;

    // Printhead carriage passes (4 bidirectional passes)
    for (let p = 0; p < passStarts.length; p++) {
      const start = passStarts[p];
      if (t >= start && t <= start + passDuration) {
        const dt = t - start;
        const u = dt / passDuration;
        const passEnv = Math.sin(Math.PI * u);
        const dir = p % 2 === 0 ? 1 : -1;
        const pan = dir * (-0.55 + 1.1 * u);

        // Carriage belt glide pitch
        const glideFreq = 240 + 170 * Math.sin(Math.PI * u);
        carriagePhase += (2 * Math.PI * glideFreq) / SAMPLE_RATE;
        const belt = (Math.sin(carriagePhase) + 0.3 * Math.sin(carriagePhase * 2)) * 0.14 * passEnv;

        // Inkjet / thermal printhead micro-bursts
        const burstGate = 0.55 + 0.45 * Math.sin(2 * Math.PI * 38 * dt);
        const headNoise = headBp.process(white) * passEnv * burstGate * 0.36;

        addStereo(buf, i, belt + headNoise, pan);
      }

      // Paper-feed micro-step right after each pass
      const feedStart = start + passDuration + 0.02;
      if (t >= feedStart && t <= feedStart + 0.10) {
        const fdt = t - feedStart;
        const feedEnv = Math.sin((Math.PI * fdt) / 0.10);
        const feedSample = feedBp.process(n) * feedEnv * 0.38;
        addStereo(buf, i, feedSample, 0);
      }
    }
  }

  finalizeBuffer(buf, 0.85, 0.015, 0.05);
  return buf;
}

// ---------------------------------------------------------------------------
// 5. paper-emerge.wav (~1.2s)
// Soft paper sliding out onto output tray + gentle paper settle
// ---------------------------------------------------------------------------
function synthPaperEmerge() {
  const duration = 1.2;
  const buf = createStereoBuffer(duration);
  const rng = createRng(505);
  const pink = createPinkNoise(rng);

  const slideBp = createBiquad('bandpass', 1500, 1.3);
  const airBp = createBiquad('bandpass', 420, 1.1);
  const crispBp = createBiquad('bandpass', 4200, 2.0);

  for (let i = 0; i < buf.length; i++) {
    const t = i / SAMPLE_RATE;
    const n = pink();
    const white = rng() * 2 - 1;

    // Paper exit slide (0.04s -> 0.86s)
    const slideEnv = smoothstep(0.04, 0.15, t) * (1 - smoothstep(0.62, 0.88, t));
    slideBp.setFreq(1300 + 850 * smoothstep(0.05, 0.85, t), 1.3);
    const slide = slideBp.process(n) * 1.1 + crispBp.process(white) * 0.25;
    addStereo(buf, i, slide * slideEnv * 0.52, -0.08 + 0.16 * smoothstep(0, 0.85, t));

    // Gentle paper settle onto output tray (0.72s -> 1.15s)
    if (t >= 0.72) {
      const dt = t - 0.72;
      const settleEnv = smoothstep(0, 0.06, dt) * Math.exp(-dt * 6.5);
      const cushion = airBp.process(n) * settleEnv * 0.75;
      addStereo(buf, i, cushion, 0.05);
    }
  }

  finalizeBuffer(buf, 0.82, 0.01, 0.04);
  return buf;
}

// ---------------------------------------------------------------------------
// 6. paper-float-whoosh.wav (~2.0s)
// Smooth airy rising whoosh + layered paper flutter
// ---------------------------------------------------------------------------
function synthPaperFloatWhoosh() {
  const duration = 2.0;
  const buf = createStereoBuffer(duration);
  const rng = createRng(606);
  const pink = createPinkNoise(rng);

  const whooshBp = createBiquad('bandpass', 300, 1.2);
  const flutterBp1 = createBiquad('bandpass', 2200, 2.2);
  const flutterBp2 = createBiquad('bandpass', 3400, 2.4);
  let subPhase = 0;

  for (let i = 0; i < buf.length; i++) {
    const t = i / SAMPLE_RATE;
    const n = pink();
    const white = rng() * 2 - 1;

    // Rising airy whoosh
    const whooshEnv = smoothstep(0.05, 0.75, t) * (1 - smoothstep(1.15, 1.95, t));
    const whooshFreq = 220 + 2100 * Math.pow(smoothstep(0.05, 1.45, t), 1.3);
    whooshBp.setFreq(whooshFreq, 1.25);
    const whoosh = whooshBp.process(n) * whooshEnv * 0.85;

    // Soft sub-air swell
    subPhase += (2 * Math.PI * (85 + 55 * smoothstep(0.1, 1.2, t))) / SAMPLE_RATE;
    const sub = Math.sin(subPhase) * whooshEnv * 0.16;
    buf.left[i] += whoosh * 0.9 + sub;
    buf.right[i] += whoosh * 0.9 + sub;

    // Layered stereo paper flutter (0.30s -> 1.80s)
    if (t >= 0.25 && t <= 1.85) {
      const fEnv = smoothstep(0.25, 0.55, t) * (1 - smoothstep(1.30, 1.85, t));
      const mod1 = 0.5 + 0.5 * Math.sin(2 * Math.PI * 14.5 * t);
      const mod2 = 0.5 + 0.5 * Math.sin(2 * Math.PI * 19.2 * t + 1.4);

      const f1 = flutterBp1.process(white) * mod1 * fEnv * 0.28;
      const f2 = flutterBp2.process(n) * mod2 * fEnv * 0.34;
      addStereo(buf, i, f1, -0.55 * Math.sin(2 * Math.PI * 0.8 * t));
      addStereo(buf, i, f2, 0.55 * Math.cos(2 * Math.PI * 0.7 * t));
    }
  }

  finalizeBuffer(buf, 0.85, 0.02, 0.06);
  return buf;
}

// ---------------------------------------------------------------------------
// 7. logo-reveal-impact.wav (~2.0s)
// Deep cinematic sub-bass impact + warm airy shimmer
// ---------------------------------------------------------------------------
function synthLogoRevealImpact() {
  const duration = 2.0;
  const buf = createStereoBuffer(duration);
  const rng = createRng(707);
  const pink = createPinkNoise(rng);

  const shimmerHp = createBiquad('highpass', 3200, 0.7);
  const impactLp = createBiquad('lowpass', 260, 0.8);

  let subPhase = 0;
  let punchPhase = 0;
  const chordFreqs = [146.83, 220.0, 293.66, 329.63, 440.0]; // D3, A3, D4, E4, A4
  const chordPhasesL = chordFreqs.map(() => 0);
  const chordPhasesR = chordFreqs.map(() => 0);

  for (let i = 0; i < buf.length; i++) {
    const t = i / SAMPLE_RATE;
    const n = pink();

    // Deep sub-bass impact
    const subFreq = 36 + 64 * Math.exp(-t * 9.5);
    subPhase += (2 * Math.PI * subFreq) / SAMPLE_RATE;
    const subEnv = smoothstep(0, 0.012, t) * Math.exp(-t * 2.1);
    const sub = Math.sin(subPhase) * subEnv * 0.68;

    // Punchy low-mid transient
    const punchFreq = 58 + 140 * Math.exp(-t * 28);
    punchPhase += (2 * Math.PI * punchFreq) / SAMPLE_RATE;
    const punchEnv = smoothstep(0, 0.004, t) * Math.exp(-t * 14);
    const punch = impactLp.process(Math.sin(punchPhase) + n * 0.35) * punchEnv * 0.45;

    buf.left[i] += sub + punch;
    buf.right[i] += sub + punch;

    // Warm airy shimmer blooming right after impact
    const shimEnv = smoothstep(0.03, 0.25, t) * Math.exp(-t * 1.45);
    let shimL = 0;
    let shimR = 0;
    for (let v = 0; v < chordFreqs.length; v++) {
      const f = chordFreqs[v];
      const detune = 1 + (v % 2 === 0 ? 0.0028 : -0.0028);
      chordPhasesL[v] += (2 * Math.PI * f) / SAMPLE_RATE;
      chordPhasesR[v] += (2 * Math.PI * f * detune) / SAMPLE_RATE;
      const w = 1 / (1 + v * 0.35);
      shimL += Math.sin(chordPhasesL[v]) * w;
      shimR += Math.sin(chordPhasesR[v]) * w;
    }

    const airHalo = shimmerHp.process(n) * shimEnv * 0.22;
    buf.left[i] += shimL * 0.14 * shimEnv + airHalo;
    buf.right[i] += shimR * 0.14 * shimEnv - airHalo * 0.85;
  }

  finalizeBuffer(buf, 0.88, 0.005, 0.08);
  return buf;
}

// ---------------------------------------------------------------------------
// 8. final-transition.wav (~1.8s)
// Smooth cinematic transition swell & gradual fade-out
// ---------------------------------------------------------------------------
function synthFinalTransition() {
  const duration = 1.8;
  const buf = createStereoBuffer(duration);
  const rng = createRng(808);
  const pink = createPinkNoise(rng);

  const padLpL = createBiquad('lowpass', 600, 0.7);
  const padLpR = createBiquad('lowpass', 600, 0.7);
  const airHp = createBiquad('highpass', 2400, 0.7);

  // Resolving Dsus2 / Dmaj9 warmth (D3, A3, E4, F#4)
  const freqs = [146.83, 220.0, 329.63, 369.99];
  const phasesL = freqs.map(() => 0);
  const phasesR = freqs.map(() => 0);

  for (let i = 0; i < buf.length; i++) {
    const t = i / SAMPLE_RATE;
    const n = pink();

    const env = smoothstep(0.03, 0.55, t) * (1 - smoothstep(0.75, 1.78, t));
    const cutoff = 420 + 1650 * smoothstep(0.05, 0.70, t) * (1 - smoothstep(0.95, 1.75, t));
    padLpL.setFreq(cutoff, 0.7);
    padLpR.setFreq(cutoff, 0.7);

    let l = 0;
    let r = 0;
    for (let v = 0; v < freqs.length; v++) {
      const f = freqs[v];
      const detune = 1 + (v % 2 === 0 ? 0.002 : -0.002);
      phasesL[v] += (2 * Math.PI * f) / SAMPLE_RATE;
      phasesR[v] += (2 * Math.PI * f * detune) / SAMPLE_RATE;
      const w = 1 / (1 + v * 0.4);
      l += (Math.sin(phasesL[v]) + 0.2 * Math.sin(phasesL[v] * 2)) * w;
      r += (Math.sin(phasesR[v]) + 0.2 * Math.sin(phasesR[v] * 2)) * w;
    }

    const air = airHp.process(n) * env * 0.14;
    buf.left[i] += padLpL.process(l) * 0.20 * env + air;
    buf.right[i] += padLpR.process(r) * 0.20 * env + air;
  }

  finalizeBuffer(buf, 0.80, 0.02, 0.10);
  return buf;
}

// ---------------------------------------------------------------------------
// 9. penguin-footstep.wav (~0.25s)
// Soft, subtle snowy/cartoon footstep tap
// ---------------------------------------------------------------------------
function synthPenguinFootstep() {
  const duration = 0.25;
  const buf = createStereoBuffer(duration);
  const rng = createRng(909);
  const pink = createPinkNoise(rng);

  const snowBp = createBiquad('bandpass', 1250, 1.4);
  const crispBp = createBiquad('bandpass', 3200, 2.0);
  let thumpPhase = 0;

  for (let i = 0; i < buf.length; i++) {
    const t = i / SAMPLE_RATE;
    const n = pink();
    const white = rng() * 2 - 1;

    // Soft padded foot tap (160Hz -> 65Hz)
    const tapEnv = smoothstep(0, 0.008, t) * Math.exp(-t * 32);
    const tapFreq = 65 + 95 * Math.exp(-t * 28);
    thumpPhase += (2 * Math.PI * tapFreq) / SAMPLE_RATE;
    const tap = Math.sin(thumpPhase) * tapEnv * 0.36;

    // Light powdery snow crunch
    const crunchEnv = smoothstep(0.005, 0.025, t) * Math.exp(-t * 18);
    const grain = 0.7 + 0.3 * Math.sin(2 * Math.PI * 52 * t);
    const snow = (snowBp.process(n) * 0.8 + crispBp.process(white) * 0.25) * crunchEnv * grain * 0.45;

    addStereo(buf, i, tap + snow, 0);
  }

  finalizeBuffer(buf, 0.72, 0.005, 0.03);
  return buf;
}

// ---------------------------------------------------------------------------
// 10. penguin-flipper.wav (~0.45s)
// Soft fabric/flipper movement + gentle paper pickup/rustle
// ---------------------------------------------------------------------------
function synthPenguinFlipper() {
  const duration = 0.45;
  const buf = createStereoBuffer(duration);
  const rng = createRng(1010);
  const pink = createPinkNoise(rng);

  const clothBp = createBiquad('bandpass', 620, 1.1);
  const paperBp = createBiquad('bandpass', 2500, 1.8);

  for (let i = 0; i < buf.length; i++) {
    const t = i / SAMPLE_RATE;
    const n = pink();
    const white = rng() * 2 - 1;

    // Soft flipper/cloth brush (0.01s -> 0.28s)
    const clothEnv = smoothstep(0.01, 0.09, t) * (1 - smoothstep(0.16, 0.30, t));
    clothBp.setFreq(480 + 420 * smoothstep(0.01, 0.28, t), 1.1);
    const cloth = clothBp.process(n) * clothEnv * 0.65;

    // Gentle paper pickup/rustle (0.14s -> 0.42s)
    let paper = 0;
    if (t >= 0.14) {
      const dt = t - 0.14;
      const paperEnv = smoothstep(0, 0.05, dt) * (1 - smoothstep(0.16, 0.28, dt));
      const rustleMod = 0.65 + 0.35 * Math.sin(2 * Math.PI * 16 * dt);
      paper = paperBp.process(n * 0.7 + white * 0.3) * paperEnv * rustleMod * 0.48;
    }

    addStereo(buf, i, cloth, -0.12);
    addStereo(buf, i, paper, 0.14);
  }

  finalizeBuffer(buf, 0.74, 0.008, 0.035);
  return buf;
}

// ---------------------------------------------------------------------------
// 11. button-click.wav (~0.18s)
// Light, crisp tactile printer button-press click
// ---------------------------------------------------------------------------
function synthButtonClick() {
  const duration = 0.18;
  const buf = createStereoBuffer(duration);
  const rng = createRng(1111);

  const clickBp = createBiquad('bandpass', 2700, 2.8);
  const releaseBp = createBiquad('bandpass', 2100, 2.6);
  let bodyPhase = 0;

  for (let i = 0; i < buf.length; i++) {
    const t = i / SAMPLE_RATE;
    const white = rng() * 2 - 1;

    // Primary tactile switch press at 0.01s
    if (t >= 0.01) {
      const dt = t - 0.01;
      const click = clickBp.process(white) * Math.exp(-dt * 140) * 1.1;
      const bodyFreq = 90 + 110 * Math.exp(-dt * 45);
      bodyPhase += (2 * Math.PI * bodyFreq) / SAMPLE_RATE;
      const body = Math.sin(bodyPhase) * Math.exp(-dt * 55) * 0.35;
      addStereo(buf, i, click + body, 0.04);
    }

    // Subtle switch release micro-tick at 0.075s
    if (t >= 0.075) {
      const dt = t - 0.075;
      const rel = releaseBp.process(white) * Math.exp(-dt * 160) * 0.38;
      addStereo(buf, i, rel, 0.04);
    }
  }

  finalizeBuffer(buf, 0.78, 0.003, 0.02);
  return buf;
}

// ---------------------------------------------------------------------------
// 12. penguin-present.wav (~0.75s)
// Subtle, warm, playful character accent chime when Fedro presents printout
// ---------------------------------------------------------------------------
function synthPenguinPresent() {
  const duration = 0.75;
  const buf = createStereoBuffer(duration);
  const rng = createRng(1212);
  const pink = createPinkNoise(rng);
  const airHp = createBiquad('highpass', 3600, 0.7);

  // Two-note warm playful marimba/bell accent: E5 (659.25Hz) -> A5 (880Hz)
  const notes = [
    { start: 0.02, freq: 659.25, pan: -0.15, decay: 6.5 },
    { start: 0.13, freq: 880.0, pan: 0.15, decay: 4.5 },
  ];
  const p1 = [0, 0];
  const p2 = [0, 0];

  for (let i = 0; i < buf.length; i++) {
    const t = i / SAMPLE_RATE;
    const n = pink();

    for (let k = 0; k < notes.length; k++) {
      const note = notes[k];
      if (t >= note.start) {
        const dt = t - note.start;
        const env = smoothstep(0, 0.008, dt) * Math.exp(-dt * note.decay);
        p1[k] += (2 * Math.PI * note.freq) / SAMPLE_RATE;
        p2[k] += (2 * Math.PI * note.freq * 2) / SAMPLE_RATE;
        const tone = (Math.sin(p1[k]) + 0.28 * Math.sin(p2[k]) * Math.exp(-dt * 9)) * env * 0.34;
        addStereo(buf, i, tone, note.pan);
      }
    }

    const sparkleEnv = smoothstep(0.04, 0.18, t) * Math.exp(-t * 5.0);
    const sparkle = airHp.process(n) * sparkleEnv * 0.10;
    buf.left[i] += sparkle;
    buf.right[i] -= sparkle * 0.8;
  }

  finalizeBuffer(buf, 0.78, 0.006, 0.05);
  return buf;
}

function main() {
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });

  const specs = [
    ['printer-reveal.wav', synthPrinterReveal, false],
    ['paper-insert.wav', synthPaperInsert, false],
    ['roller-engage.wav', synthRollerEngage, false],
    ['printing-operation.wav', synthPrintingOperation, false],
    ['paper-emerge.wav', synthPaperEmerge, false],
    ['paper-float-whoosh.wav', synthPaperFloatWhoosh, false],
    ['logo-reveal-impact.wav', synthLogoRevealImpact, false],
    ['final-transition.wav', synthFinalTransition, false],
    ['penguin-footstep.wav', synthPenguinFootstep, true],
    ['penguin-flipper.wav', synthPenguinFlipper, true],
    ['button-click.wav', synthButtonClick, true],
    ['penguin-present.wav', synthPenguinPresent, true],
  ];

  for (const [filename, synthFn, alwaysWrite] of specs) {
    const outPath = path.join(OUTPUT_DIR, filename);
    if (!alwaysWrite && fs.existsSync(outPath)) {
      console.log(`Preserved existing ${filename}`);
      continue;
    }
    const buf = synthFn();
    writeWavFile(outPath, buf);
    const sizeKb = (fs.statSync(outPath).size / 1024).toFixed(1);
    const durSec = (buf.length / SAMPLE_RATE).toFixed(2);
    console.log(`Generated ${filename} (${durSec}s, ${sizeKb} KB)`);
  }
}

main();
