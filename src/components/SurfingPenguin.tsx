import React, { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

type SurfingPhase = 'poised' | 'surfing' | 'launching' | 'dived' | 'swimming';

// Procedural Web Audio API sound effects for penguin jumps & water dive splashes
function createPenguinSfx() {
  let audioCtx: AudioContext | null = null;
  let noiseBuffer: AudioBuffer | null = null;

  const ensureCtx = (): AudioContext | null => {
    if (typeof window === 'undefined') return null;
    if (!audioCtx) {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!Ctx) return null;
      audioCtx = new Ctx();
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  };

  const getNoiseBuffer = (ctx: AudioContext): AudioBuffer => {
    if (noiseBuffer && noiseBuffer.sampleRate === ctx.sampleRate) {
      return noiseBuffer;
    }
    const len = Math.floor(ctx.sampleRate * 0.7);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    noiseBuffer = buf;
    return buf;
  };

  // Playful arcade spring-hop whoosh when penguin jumps / does a stunt
  const playJump = (volume = 0.14) => {
    const ctx = ensureCtx();
    if (!ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(640, now + 0.13);
    osc.frequency.exponentialRampToValueAtTime(480, now + 0.21);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.24);
  };

  // Higher-arc launch whoosh when penguin leaps into the water dive
  const playDiveJump = () => {
    const ctx = ensureCtx();
    if (!ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(210, now);
    osc.frequency.exponentialRampToValueAtTime(760, now + 0.18);
    osc.frequency.exponentialRampToValueAtTime(360, now + 0.36);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.2, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.4);

    // Breezy air-whoosh layer
    const noise = ctx.createBufferSource();
    noise.buffer = getNoiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(650, now);
    filter.frequency.exponentialRampToValueAtTime(2200, now + 0.22);
    filter.Q.value = 1.6;

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.001, now);
    nGain.gain.linearRampToValueAtTime(0.09, now + 0.06);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);

    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + 0.32);
  };

  // Juicy water plop + filtered splash + rising bubble pops when penguin dives in
  const playWaterSplash = () => {
    const ctx = ensureCtx();
    if (!ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;

    // 1. Water entry plop
    const plop = ctx.createOscillator();
    const plopGain = ctx.createGain();
    plop.type = 'sine';
    plop.frequency.setValueAtTime(420, now);
    plop.frequency.exponentialRampToValueAtTime(115, now + 0.14);
    plopGain.gain.setValueAtTime(0.001, now);
    plopGain.gain.linearRampToValueAtTime(0.26, now + 0.015);
    plopGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    plop.connect(plopGain);
    plopGain.connect(ctx.destination);
    plop.start(now);
    plop.stop(now + 0.2);

    // 2. Crisp white-noise splash burst
    const splash = ctx.createBufferSource();
    splash.buffer = getNoiseBuffer(ctx);
    const lp = ctx.createBiquadFilter();
    lp.type = 'bandpass';
    lp.frequency.setValueAtTime(1400, now);
    lp.frequency.exponentialRampToValueAtTime(420, now + 0.48);
    lp.Q.value = 0.85;

    const splashGain = ctx.createGain();
    splashGain.gain.setValueAtTime(0.001, now);
    splashGain.gain.linearRampToValueAtTime(0.28, now + 0.02);
    splashGain.gain.exponentialRampToValueAtTime(0.001, now + 0.52);

    splash.connect(lp);
    lp.connect(splashGain);
    splashGain.connect(ctx.destination);
    splash.start(now);
    splash.stop(now + 0.55);

    // 3. Three playful rising water bubble pops
    [0.09, 0.18, 0.27].forEach((offset, idx) => {
      const bOsc = ctx.createOscillator();
      const bGain = ctx.createGain();
      const baseF = 340 + idx * 145;
      bOsc.type = 'sine';
      bOsc.frequency.setValueAtTime(baseF, now + offset);
      bOsc.frequency.exponentialRampToValueAtTime(baseF * 1.9, now + offset + 0.065);
      bGain.gain.setValueAtTime(0.001, now + offset);
      bGain.gain.linearRampToValueAtTime(0.11, now + offset + 0.012);
      bGain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.075);
      bOsc.connect(bGain);
      bGain.connect(ctx.destination);
      bOsc.start(now + offset);
      bOsc.stop(now + offset + 0.085);
    });
  };

  const unlock = () => {
    ensureCtx();
  };

  const destroy = () => {
    if (audioCtx && audioCtx.state !== 'closed') {
      audioCtx.close().catch(() => {});
    }
    audioCtx = null;
  };

  return { playJump, playDiveJump, playWaterSplash, unlock, destroy };
}

const PALETTE: Record<string, string> = {
  '.': '',
  K: '#111827', // Dark pixel outline
  B: '#1e293b', // Penguin black body
  W: '#f8fafc', // Penguin white belly
  O: '#f97316', // Orange beak / feet
  Y: '#fbbf24', // Bright orange-gold highlight
  C: '#38bdf8', // Icy-blue beanie / scarf
  L: '#bae6fd', // Light ice highlight
  R: '#ef4444', // Printango red surfboard
  F: '#fb923c', // Surfboard orange trim
  G: '#0f172a', // Sunglasses
  S: '#7dd3fc', // Sunglasses glint
  T: '#0891b2', // Turquoise wave deep
  U: '#06b6d4', // Turquoise wave mid
  E: '#ffffff', // Crisp white foam
};

// 18x20 GBA Pixel-Art Surfing Penguin + Red/Orange Surfboard
const SURF_SPRITE_A: string[] = [
  '......KKKK........',
  '.....KLLLLK.......',
  '....KCCCCCCK......',
  '...KCCCCCCCCK.....',
  '...KGGGGGGGGK.....',
  '...KGSGGKGSGK.....',
  '...KBBBBYOOOK.....',
  '..KLLLLKWWWWK.....',
  '.KCCCKBWWWWWWK....',
  '.KCCKBWWWWWWWWK...',
  '..KKKBBWWWWWWWBK..',
  '....KBBBWWWWBBBK..',
  '....KBBBWWWWBBK...',
  '.....KOOOKOOOK....',
  '..KKKKYYYKYYYK....',
  '.KRRRRRRRRRRRRK...',
  'KRRFFFFFFFFFFRRK..',
  '.KKKKKKKKKKKKKK...',
];

const SURF_SPRITE_B: string[] = [
  '......KKKK........',
  '.....KLLLLK.......',
  '....KCCCCCCK......',
  '...KCCCCCCCCK.....',
  '...KGGGGGGGGK.....',
  '...KGSGGKGSGK.....',
  '...KBBBBYOOOK.....',
  '.KLLLLKWWWWWK.....',
  'KCCCKBBWWWWWWK....',
  '.KKK.BWWWWWWWWK...',
  '....KBBWWWWWWWBK..',
  '....KBBBWWWWBBBK..',
  '....KBBBWWWWBBK...',
  '.....KOOOKOOOK....',
  '..KKKKYYYKYYYK....',
  '.KRRRRRRRRRRRRK...',
  'KRRFFFFFFFFFFRRK..',
  '.KKKKKKKKKKKKKK...',
];

// 20x12 Horizontal 2D-Game Swimming Penguin (facing right +X)
const SWIM_SPRITE_A: string[] = [
  '............KKKK....',
  '...........KCCCCK...',
  '.......KKKKKGGGGK...',
  '.....KKBBBBBBGSGK...',
  '....KBBBBWWWWYOOOK..',
  '.KKKBBBBWWWWWWWWK...',
  'KOOOBBBBWWWWWWKK....',
  '.KKKBBBBWWBKKKK.....',
  '....KKKKBBBK........',
  '.......KBBK.........',
  '........KK..........',
];

const SWIM_SPRITE_B: string[] = [
  '............KKKK....',
  '...........KCCCCK...',
  '.......KKKKKGGGGK...',
  '.....KKBBBBBBGSGK...',
  '....KBBBBWWWWYOOOK..',
  '.KKKBBBBWWWWWWWWK...',
  'KOOOBBBBWWWWWWKK....',
  '.KKKBBBBWWBKKKK.....',
  '....KKKKKKKK........',
  '......KBBBBK........',
  '.......KKKK.........',
];

// Streamlined head-first diver sprite (facing +X along parabola tangent)
const DIVE_SPRITE: string[] = [
  '.............KKKK.....',
  '............KCCCCK....',
  '......KKKKKKKGGGGK....',
  '....KKBBBBBBBBGSGK....',
  '..KKKBBBBWWWWWYOOOK...',
  'KOOOBBBBBWWWWWWWWKK...',
  '..KKKBBBBWWWWKKKK.....',
  '....KKKKKKKKKK........',
];

// 22x10 Curled GBA Pixel-Art Turquoise Wave with White Foam Crest
const WAVE_SPRITE_A: string[] = [
  '....KEEEK.............',
  '..KEEEEEEEK...........',
  '.KEEEUUUEEEK..........',
  '.KEEUUTTTUUEK.........',
  '..KKTTTTTTTUEK........',
  '....KTTTTTTTUEK..KEE..',
  '..KKTTTTTTTTUUUKEEEEK.',
  'KTTTTTTTTTTTTTTTTUUEEK',
  'KTTTTTTTTTTTTTTTTTTTEK',
  '.KKKKKKKKKKKKKKKKKKKK.',
];

const WAVE_SPRITE_B: string[] = [
  '...KEEEEK.............',
  '.KEEEEEEEEK...........',
  '.KEEUUUUEEEK..........',
  '..KKTTTTUUUEK.........',
  '...KTTTTTTTUEK........',
  '..KTTTTTTTTTUEK.KEEEK.',
  '.KTTTTTTTTTTUUUKEEEEK.',
  'KTTTTTTTTTTTTTTTTUUEEK',
  'KTTTTTTTTTTTTTTTTTTTEK',
  '.KKKKKKKKKKKKKKKKKKKK.',
];

function drawPixelGrid(
  ctx: CanvasRenderingContext2D,
  grid: string[],
  px: number,
  originX: number,
  originY: number
) {
  for (let row = 0; row < grid.length; row++) {
    const line = grid[row];
    for (let col = 0; col < line.length; col++) {
      const ch = line[col];
      const color = PALETTE[ch];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(
        Math.round(originX + col * px),
        Math.round(originY + row * px),
        px,
        px
      );
    }
  }
}

interface PixelParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

export const SurfingPenguin: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [phase, setPhase] = useState<SurfingPhase>('poised');
  const [splashActive, setSplashActive] = useState(false);

  const stateRef = useRef<{
    progress: number;
    atFooter: boolean;
    phase: SurfingPhase;
    splashActive: boolean;
  }>({
    progress: 0,
    atFooter: false,
    phase: 'poised',
    splashActive: false,
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.imageSmoothingEnabled = false;
    };
    resize();

    const syncPhase = (nextPhase: SurfingPhase, nextSplash: boolean) => {
      if (stateRef.current.phase !== nextPhase) {
        stateRef.current.phase = nextPhase;
        setPhase(nextPhase);
      }
      if (stateRef.current.splashActive !== nextSplash) {
        stateRef.current.splashActive = nextSplash;
        setSplashActive(nextSplash);
      }
    };

    const updateScroll = () => {
      const docEl = document.documentElement;
      const scrollY = window.scrollY || docEl.scrollTop || 0;
      const maxScroll = Math.max(1, docEl.scrollHeight - window.innerHeight);
      const realProgress = Math.min(1, Math.max(0, scrollY / maxScroll));

      // Only dive when the user has genuinely reached the footer ocean wave pool at the very end
      const waterEl = document.querySelector<HTMLElement>('.hp-footer-water');
      let atFooter = false;
      if (waterEl) {
        const rect = waterEl.getBoundingClientRect();
        atFooter = rect.top <= window.innerHeight - 28 && maxScroll - scrollY <= 90;
      } else {
        atFooter = maxScroll > 200 && maxScroll - scrollY <= 40;
      }

      stateRef.current.progress = realProgress;
      stateRef.current.atFooter = atFooter;
    };

    updateScroll();

    const onScroll = () => updateScroll();
    window.addEventListener('scroll', onScroll, { passive: true });

    const st = ScrollTrigger.create({
      trigger: document.documentElement,
      start: 'top top',
      end: 'bottom bottom',
      onUpdate: () => updateScroll(),
    });

    const onResize = () => {
      resize();
      ScrollTrigger.refresh();
      updateScroll();
    };
    window.addEventListener('resize', onResize);

    // Animation loop state
    let surfTime = 0;
    let stuntTimer = 2.6;
    let stunt: { type: number; t: number; dur: number } | null = null;
    let diveTimer = 0;
    let footerTime = 0;
    let lastX = width * 0.72;
    let splashSpawned = false;
    let diveJumpPlayed = false;
    const particles: PixelParticle[] = [];

    const sfx = createPenguinSfx();
    const onUnlockAudio = () => sfx.unlock();
    window.addEventListener('pointerdown', onUnlockAudio, { passive: true });
    window.addEventListener('keydown', onUnlockAudio, { passive: true });
    window.addEventListener('touchstart', onUnlockAudio, { passive: true });

    const spawnBurst = (
      bx: number,
      by: number,
      count: number,
      colors: string[],
      speedScale = 1
    ) => {
      for (let i = 0; i < count; i++) {
        const ang = (i / count) * Math.PI * 2 + Math.random() * 0.35;
        const spd = (60 + Math.random() * 130) * speedScale;
        particles.push({
          x: bx,
          y: by,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 45 * speedScale,
          life: 0,
          maxLife: 0.45 + Math.random() * 0.35,
          color: colors[i % colors.length],
          size: Math.random() < 0.5 ? 3 : 4,
        });
      }
    };

    let rafId = 0;
    let lastNow = performance.now();

    const tick = (now: number) => {
      const dt = Math.min((now - lastNow) / 1000, 0.05);
      lastNow = now;

      if (!document.hidden) {
        ctx.clearRect(0, 0, width, height);
        ctx.imageSmoothingEnabled = false;

        const isMobile = width < 768;
        const px = isMobile ? 3 : 4;
        const { progress: p, atFooter } = stateRef.current;

        let nextPhase: SurfingPhase = 'surfing';
        let nextSplash = false;

        let drawX = width * 0.5;
        let drawY = height * 0.25;
        let facing = 1;
        let rotation = 0;
        let scaleX = 1;
        let scaleY = 1;
        let mode: 'surf' | 'dive' | 'swim' = 'surf';
        let showWave = true;

        if (reducedMotion) {
          drawX = width - (isMobile ? 74 : 110);
          drawY = height * 0.2;
          nextPhase = atFooter ? 'swimming' : 'poised';
        } else if (atFooter) {
          if (!diveJumpPlayed) {
            diveJumpPlayed = true;
            sfx.playDiveJump();
          }
          diveTimer += dt;
          const diveDur = 0.9;
          const waterEl = document.querySelector<HTMLElement>('.hp-footer-water');
          const waterRect = waterEl?.getBoundingClientRect();
          const waterSurfaceY = waterRect
            ? waterRect.top + waterRect.height * 0.36
            : height - (isMobile ? 72 : 92);
          const swimDepthY = waterRect
            ? waterRect.top + waterRect.height * 0.62
            : height - (isMobile ? 42 : 54);

          if (diveTimer < diveDur) {
            // 3-Stage Realistic Parabolic Dive (~0.9s) straight into the footer water pool
            nextPhase = 'dived';
            const u = diveTimer / diveDur;
            const startX = lastX;
            const endX = lastX + (lastX > width * 0.5 ? -90 : 90);
            const startY = Math.min(height * 0.72, waterSurfaceY - 90);
            const waterY = swimDepthY;
            const peakLift = isMobile ? 76 : 108;

            // Parabolic arc: springs up (0..0.3), arches head-first (0.3..0.7), pierces water (0.7..1.0)
            const xAt = (tVal: number) =>
              startX + (endX - startX) * tVal;
            const yAt = (tVal: number) =>
              startY + (waterY - startY) * tVal - Math.sin(tVal * Math.PI) * peakLift;

            drawX = xAt(u);
            drawY = yAt(u);

            const dtSample = 0.02;
            const dx = xAt(Math.min(1, u + dtSample)) - xAt(Math.max(0, u - dtSample));
            const dy = yAt(Math.min(1, u + dtSample)) - yAt(Math.max(0, u - dtSample));

            facing = 1; // rotation follows full 2D tangent directly
            rotation = Math.atan2(dy, dx);
            mode = u >= 0.25 ? 'dive' : 'surf';
            showWave = false;

            // Stage 3 (70–100%): Water entry & pixel splash + foam rings at waterline
            if (u >= 0.7) {
              nextSplash = true;
              if (!splashSpawned) {
                splashSpawned = true;
                sfx.playWaterSplash();
                spawnBurst(
                  drawX,
                  waterSurfaceY,
                  24,
                  ['#ffffff', '#bae6fd', '#38bdf8', '#06b6d4'],
                  1.45
                );
              }
            }
          } else {
            // Continuous 2D-game swimming INSIDE the footer water pool
            footerTime += dt;
            const swimAngle = footerTime * 0.88;
            const swimDir = Math.cos(swimAngle) >= 0 ? 1 : -1;
            const span = isMobile ? width * 0.34 : width * 0.38;

            drawX = width * 0.5 + Math.sin(swimAngle) * span;
            drawY = swimDepthY + Math.sin(footerTime * 4.2) * 5;
            facing = swimDir;
            nextPhase = 'swimming';
            nextSplash = false;
            mode = 'swim';
            showWave = false;
            rotation = Math.sin(footerTime * 7) * 0.06;

            if (Math.random() < 0.45) {
              particles.push({
                x: drawX - facing * 10 * px,
                y: drawY + 2 * px + (Math.random() - 0.5) * 6,
                vx: -facing * (25 + Math.random() * 35),
                vy: -12 - Math.random() * 20,
                life: 0,
                maxLife: 0.4 + Math.random() * 0.25,
                color: Math.random() < 0.5 ? '#ffffff' : '#7dd3fc',
                size: px,
              });
            }
          }
        } else if (p >= 0.97) {
          if (!diveJumpPlayed) {
            diveJumpPlayed = true;
            sfx.playDiveJump();
          }
          diveTimer = 0;
          footerTime = 0;
          splashSpawned = false;
          nextPhase = 'launching';
          showWave = false;
          const u = (p - 0.97) / 0.03;
          drawX = lastX;
          drawY = height * (0.68 - Math.sin(u * Math.PI) * 0.1 + u * 0.14);
          rotation = u * Math.PI * 2;
        } else {
          // Continuous autonomous surfing across viewport + scroll Y
          diveTimer = 0;
          footerTime = 0;
          splashSpawned = false;
          diveJumpPlayed = false;
          surfTime += dt;
          nextPhase = p < 0.12 ? 'poised' : 'surfing';

          const spanX = isMobile ? width * 0.34 : width * 0.39;
          const xWave = Math.sin(surfTime * 0.78) * spanX;
          const xVel = Math.cos(surfTime * 0.78);
          facing = xVel >= 0 ? 1 : -1;

          const baseScrollY =
            height * (0.2 + (Math.min(1, p / 0.97)) * 0.52);
          const diagBob = Math.sin(surfTime * 1.56) * 18;

          drawX = width * 0.5 + xWave;
          drawY = baseScrollY + diagBob;
          lastX = drawX;

          // Random stunts every ~2.8–4.2s
          if (stunt) {
            stunt.t += dt;
            const su = stunt.t / stunt.dur;
            if (su >= 1) {
              stunt = null;
            } else {
              const arc = Math.sin(su * Math.PI);
              drawY -= arc * (isMobile ? 42 : 64);
              if (stunt.type === 0) {
                // 360 Backflip
                rotation = -facing * su * Math.PI * 2;
              } else if (stunt.type === 1) {
                // Barrel Roll (horizontal pixel spin)
                scaleX = Math.cos(su * Math.PI * 2);
                if (Math.abs(scaleX) < 0.15) scaleX = 0.15 * Math.sign(scaleX || 1);
              } else {
                // High Ollie Air Jump
                rotation = facing * -0.22 * arc;
                scaleY = 1 + arc * 0.08;
              }
            }
          } else {
            stuntTimer -= dt;
            if (stuntTimer <= 0 && p >= 0.08) {
              stuntTimer = 2.8 + Math.random() * 1.4;
              stunt = {
                type: Math.floor(Math.random() * 3),
                t: 0,
                dur: 0.78,
              };
              sfx.playJump(0.14);
              spawnBurst(
                drawX,
                drawY + 6 * px,
                10,
                ['#ffffff', '#bae6fd', '#38bdf8'],
                0.75
              );
            }
            rotation = facing * 0.08 * Math.sin(surfTime * 2.2);
          }

          // Trailing pixel spray droplets
          if (Math.random() < 0.42) {
            particles.push({
              x: drawX - facing * 8 * px,
              y: drawY + 6 * px,
              vx: -facing * (35 + Math.random() * 45),
              vy: -15 - Math.random() * 25,
              life: 0,
              maxLife: 0.35 + Math.random() * 0.25,
              color: Math.random() < 0.6 ? '#ffffff' : '#38bdf8',
              size: px,
            });
          }
        }

        syncPhase(nextPhase, nextSplash);

        // Update & draw pixel particles
        for (let i = particles.length - 1; i >= 0; i--) {
          const pt = particles[i];
          pt.life += dt;
          if (pt.life >= pt.maxLife) {
            particles.splice(i, 1);
            continue;
          }
          pt.x += pt.vx * dt;
          pt.y += pt.vy * dt;
          pt.vy += 190 * dt;
          ctx.globalAlpha = Math.max(0, 1 - pt.life / pt.maxLife);
          ctx.fillStyle = pt.color;
          ctx.fillRect(Math.round(pt.x), Math.round(pt.y), pt.size, pt.size);
        }
        ctx.globalAlpha = 1;

        const frameIdx = Math.floor((now / 160) % 2);

        // Draw curled GBA pixel-art turquoise wave beneath/behind surfboard
        if (showWave) {
          const waveGrid = frameIdx === 0 ? WAVE_SPRITE_A : WAVE_SPRITE_B;
          const waveW = waveGrid[0].length * px;
          const waveH = waveGrid.length * px;
          ctx.save();
          ctx.translate(Math.round(drawX - facing * 6 * px), Math.round(drawY + 6 * px));
          ctx.scale(facing, 1);
          drawPixelGrid(ctx, waveGrid, px, -waveW * 0.5, -waveH * 0.3);
          ctx.restore();
        }

        // Draw GBA Pixel-Art Penguin (Surfing, Diving, or Swimming)
        const sprite =
          mode === 'dive'
            ? DIVE_SPRITE
            : mode === 'swim'
            ? frameIdx === 0
              ? SWIM_SPRITE_A
              : SWIM_SPRITE_B
            : frameIdx === 0
            ? SURF_SPRITE_A
            : SURF_SPRITE_B;

        const spW = sprite[0].length * px;
        const spH = sprite.length * px;

        ctx.save();
        ctx.translate(Math.round(drawX), Math.round(drawY));
        ctx.rotate(rotation);
        ctx.scale(facing * scaleX, scaleY);
        drawPixelGrid(ctx, sprite, px, -spW * 0.5, -spH * 0.5);
        ctx.restore();
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('pointerdown', onUnlockAudio);
      window.removeEventListener('keydown', onUnlockAudio);
      window.removeEventListener('touchstart', onUnlockAudio);
      sfx.destroy();
      st.kill();
    };
  }, []);

  return (
    <div
      data-surfing-phase={phase}
      data-splash-active={splashActive ? 'true' : 'false'}
      aria-hidden="true"
      style={{
        position: 'fixed',
        inset: 0,
        pointerEvents: 'none',
        zIndex: 30,
      }}
    >
      <canvas
        ref={canvasRef}
        style={{
          display: 'block',
          width: '100%',
          height: '100%',
          pointerEvents: 'none',
          imageRendering: 'pixelated',
        }}
      />
    </div>
  );
};

export default SurfingPenguin;
