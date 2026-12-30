import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';

interface PrinterScrollStageProps {
  /** Normalized scroll time inside Section 1: 3.94 -> 6.94 (and up to 8.30 during dive) */
  reelRef: React.MutableRefObject<number>;
  /** 0 -> 1 real-time intro sheet drop progress on load */
  introRef: React.MutableRefObject<number>;
}

const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const seg = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
const smooth = (x: number) => x * x * (3 - 2 * x);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const eout = (x: number) => 1 - Math.pow(1 - clamp(x), 3);

// Straight 3D spoke tags mirroring Coffee Spiral's exact spoke bar system
const RIB_BARS: Array<{
  text: string;
  a: number;
  rf: number;
  rn: number;
  dn: number;
  w: number;
}> = [
  { text: 'ZERO QUEUES', a: 17.7, rf: 112, rn: 238, dn: -400, w: 42 },
  { text: 'TRUST SCORE 100', a: 4.0, rf: 230, rn: 375, dn: -350, w: 38 },
  { text: 'LIVE TRACKING', a: -170.4, rf: 192, rn: 356, dn: -380, w: 40 },
  { text: 'INSTANT PDF', a: -27.0, rf: 168, rn: 348, dn: -360, w: 40 },
  { text: '', a: 154, rf: 195, rn: 365, dn: -250, w: 9 },
  { text: '', a: -10, rf: 60, rn: 120, dn: -250, w: 8 },
  { text: '', a: 75, rf: 70, rn: 150, dn: -250, w: 7 },
];

function createSpokeTexture(
  text: string,
  len: number,
  barW: number
): THREE.CanvasTexture {
  const W = 2048;
  const H = Math.max(24, Math.round((2048 * barW) / Math.max(1, len)));
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, W, 0);
  grad.addColorStop(0, 'rgba(48, 32, 24, 0)');
  grad.addColorStop(0.03, 'rgba(48, 32, 24, 0.96)');
  grad.addColorStop(0.97, 'rgba(42, 28, 21, 0.96)');
  grad.addColorStop(1, 'rgba(42, 28, 21, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Subtle top highlight sheen
  ctx.fillStyle = 'rgba(255, 232, 216, 0.12)';
  ctx.fillRect(0, 0, W, Math.max(2, H * 0.05));

  if (text) {
    const fSize = Math.round(H * 0.72);
    ctx.font = `400 ${fSize}px "Anton", Impact, sans-serif`;
    ctx.fillStyle = '#F3E5D5';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const measured = ctx.measureText(text).width || 1;
    const maxW = W * 0.86;
    const sx = measured > maxW ? maxW / measured : 1;
    ctx.save();
    ctx.translate(W / 2, H * 0.54);
    ctx.scale(sx, 1);
    ctx.fillText(text, 0, 0);
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** Draws a crisp printed mini PDF page centered at (0,0) */
function drawPrintedSheet(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  accent: string,
  variant: number
) {
  ctx.fillStyle = '#FFFDF9';
  ctx.beginPath();
  ctx.roundRect(-w / 2, -h / 2, w, h, Math.max(2, w * 0.05));
  ctx.fill();

  ctx.strokeStyle = 'rgba(42, 30, 22, 0.14)';
  ctx.lineWidth = Math.max(0.8, w * 0.012);
  ctx.stroke();

  // Top header accent block
  ctx.fillStyle = accent;
  ctx.fillRect(-w * 0.36, -h * 0.38, w * 0.72, h * 0.13);

  // Subtle chart/image box for color variants
  if (variant % 3 === 1) {
    ctx.fillStyle = 'rgba(217, 70, 31, 0.16)';
    ctx.fillRect(-w * 0.36, -h * 0.18, w * 0.32, h * 0.24);
    ctx.fillStyle = 'rgba(42, 30, 22, 0.45)';
    ctx.fillRect(w * 0.04, -h * 0.17, w * 0.32, h * 0.04);
    ctx.fillRect(w * 0.04, -h * 0.09, w * 0.26, h * 0.04);
    ctx.fillRect(w * 0.04, -h * 0.01, w * 0.3, h * 0.04);
  } else if (variant % 3 === 2) {
    ctx.fillStyle = '#16A34A';
    ctx.globalAlpha = 0.2;
    ctx.beginPath();
    ctx.arc(0, -h * 0.04, w * 0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = '#16A34A';
    ctx.lineWidth = Math.max(1.2, w * 0.025);
    ctx.beginPath();
    ctx.arc(0, -h * 0.04, w * 0.16, -Math.PI * 0.5, Math.PI * 1.15);
    ctx.stroke();
  }

  // Body lines
  ctx.fillStyle = 'rgba(42, 30, 22, 0.42)';
  const startY = variant % 3 === 0 ? -h * 0.16 : h * 0.14;
  const rows = variant % 3 === 0 ? 5 : 3;
  for (let i = 0; i < rows; i++) {
    const lw = i === rows - 1 ? w * 0.42 : w * 0.72;
    ctx.fillRect(-w * 0.36, startY + i * h * 0.105, lw, Math.max(1.5, h * 0.036));
  }
}

export const PrinterScrollStage: React.FC<PrinterScrollStageProps> = ({
  reelRef,
  introRef,
}) => {
  const stageCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const ribCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = stageCanvasRef.current;
    const ribCanvas = ribCanvasRef.current;
    if (!canvas || !ribCanvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Set up Three.js transparent canvas for straight 3D spoke tags
    const renderer = new THREE.WebGLRenderer({
      canvas: ribCanvas,
      alpha: true,
      antialias: true,
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, 16 / 9, 1, 20000);
    camera.position.set(0, 0, 0);

    const bars: Array<{
      def: (typeof RIB_BARS)[number];
      geo: THREE.BufferGeometry;
      mat: THREE.MeshBasicMaterial;
      tex: THREE.CanvasTexture;
    }> = [];

    const buildBars = () => {
      for (const b of bars) {
        scene.remove((b as unknown as { mesh?: THREE.Mesh }).mesh!);
      }
      bars.length = 0;
      for (const def of RIB_BARS) {
        const len = Math.hypot(def.rn - def.rf, def.dn);
        const tex = createSpokeTexture(def.text, len, def.w);
        const geo = new THREE.BufferGeometry();
        const verts = new Float32Array(12);
        const uvs = new Float32Array([0, 1, 0, 0, 1, 1, 1, 0]);
        geo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
        geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
        geo.setIndex([0, 1, 2, 1, 3, 2]);
        const mat = new THREE.MeshBasicMaterial({
          map: tex,
          transparent: true,
          side: THREE.DoubleSide,
          depthWrite: false,
          toneMapped: false,
        });
        const mesh = new THREE.Mesh(geo, mat);
        mesh.frustumCulled = false;
        scene.add(mesh);
        bars.push({ def, geo, mat, tex });
      }
    };

    // Wait for Anton font before baking spoke textures so typography is sharp
    let disposed = false;
    if (document.fonts && document.fonts.load) {
      document.fonts.load('400 40px "Anton"').then(() => {
        if (!disposed) buildBars();
      });
    } else {
      buildBars();
    }

    // Deterministic spiral paper sheets & toner droplets
    const sheetMeta = Array.from({ length: 28 }, (_, i) => ({
      i,
      angleOff: i * 0.62,
      radScale: 0.42 + (i / 28) * 1.15,
      sizeScale: 0.58 + ((i * 7) % 10) * 0.055,
      tilt: ((i * 13) % 10 - 5) * 0.08,
      accent:
        i % 4 === 0
          ? '#D9461F'
          : i % 4 === 1
          ? '#2F2018'
          : i % 4 === 2
          ? '#E07A3D'
          : '#16A34A',
    }));

    const tmpA = new THREE.Vector3();
    const tmpB = new THREE.Vector3();
    const tmpD = new THREE.Vector3();
    const tmpN = new THREE.Vector3();
    const tmpW = new THREE.Vector3();
    const pA = new THREE.Vector3();
    const pB = new THREE.Vector3();
    const pTop = new THREE.Vector3();
    const pBot = new THREE.Vector3();

    let rafId = 0;

    const renderFrame = (nowMs: number) => {
      const now = nowMs / 1000;
      const t = reelRef.current; // 3.94 -> 8.30
      const intro = introRef.current; // 0 -> 1

      const W = window.innerWidth;
      const H = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const portrait = W < H * 0.9;

      if (
        canvas.width !== Math.round(W * dpr) ||
        canvas.height !== Math.round(H * dpr)
      ) {
        canvas.width = Math.round(W * dpr);
        canvas.height = Math.round(H * dpr);
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Base warm linen background
      ctx.fillStyle = '#F2ECE4';
      ctx.fillRect(0, 0, W, H);

      // Soft warm ambient glow behind the printer / vortex
      const glowCenterX = portrait ? W * 0.5 : lerp(W * 0.34, W * 0.5, smooth(seg(t, 4.4, 5.4)));
      const glowCenterY = portrait ? H * 0.62 : H * 0.52;
      const glowR = Math.max(W, H) * 0.52;
      const bgGlow = ctx.createRadialGradient(
        glowCenterX,
        glowCenterY,
        0,
        glowCenterX,
        glowCenterY,
        glowR
      );
      const vortexAmt = smooth(seg(t, 4.7, 5.9));
      bgGlow.addColorStop(0, `rgba(217, 119, 66, ${lerp(0.16, 0.28, vortexAmt)})`);
      bgGlow.addColorStop(0.55, `rgba(226, 210, 194, ${lerp(0.25, 0.35, vortexAmt)})`);
      bgGlow.addColorStop(1, 'rgba(242, 236, 228, 0)');
      ctx.fillStyle = bgGlow;
      ctx.fillRect(0, 0, W, H);

      // Scroll-driven dive darkening at end of Section 1 (6.94 -> 8.30)
      const dive = smooth(seg(t, 6.94, 8.3));
      const printerAlpha = 1 - smooth(seg(t, 5.15, 5.75));
      const pushScale = lerp(1, 2.35, smooth(seg(t, 4.45, 5.65)));

      // ============ PRINTER + FALLING PDF SHEET ============
      if (printerAlpha > 0.01) {
        ctx.save();
        ctx.globalAlpha = printerAlpha;
        const unit = portrait ? Math.min(W, H) * 0.52 : Math.min(W * 0.31, H * 0.56);
        const px = glowCenterX;
        const py = portrait ? H * 0.63 : H * 0.58;

        ctx.translate(px, py);
        ctx.scale(pushScale, pushScale);

        // Floor shadow on travertine linen slab
        const shadowGrad = ctx.createRadialGradient(
          0,
          unit * 0.44,
          unit * 0.08,
          0,
          unit * 0.44,
          unit * 0.72
        );
        shadowGrad.addColorStop(0, 'rgba(42, 30, 22, 0.24)');
        shadowGrad.addColorStop(1, 'rgba(42, 30, 22, 0)');
        ctx.fillStyle = shadowGrad;
        ctx.beginPath();
        ctx.ellipse(0, unit * 0.44, unit * 0.72, unit * 0.14, 0, 0, Math.PI * 2);
        ctx.fill();

        // Warm stone plinth under printer (echoing Coffee Spiral travertine slab)
        ctx.fillStyle = '#E5DACB';
        ctx.strokeStyle = 'rgba(42, 30, 22, 0.12)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(-unit * 0.64, unit * 0.32, unit * 1.28, unit * 0.16, 10);
        ctx.fill();
        ctx.stroke();

        // Falling input PDF sheet from top edge straight into printer!
        const feedProgress = eout(intro);
        const sheetW = unit * 0.54;
        const sheetH = unit * 0.72;
        const topStartY = -H * 0.9;
        const inputSlotY = -unit * 0.28;
        const feedScrollSink = seg(t, 3.94, 4.75) * sheetH * 0.55;
        const inputY = lerp(topStartY, inputSlotY, feedProgress) + feedScrollSink;

        ctx.save();
        // Clip sheet above input slot so it slides INSIDE the printer!
        ctx.beginPath();
        ctx.rect(-unit, -H * 2, unit * 2, H * 2 - unit * 0.14);
        ctx.clip();
        ctx.translate(0, inputY);
        ctx.rotate(lerp(-0.08, 0, feedProgress));
        ctx.shadowColor = 'rgba(42, 30, 22, 0.18)';
        ctx.shadowBlur = 18;
        ctx.shadowOffsetY = 8;
        drawPrintedSheet(ctx, sheetW, sheetH, '#D9461F', 0);
        ctx.restore();

        // Subtle falling ink ribbons framing the paper feed (echoes falling coffee stream!)
        if (feedProgress > 0.25) {
          const ribAlpha = smooth(seg(feedProgress, 0.25, 0.9)) * (1 - smooth(seg(t, 4.8, 5.2)));
          ctx.save();
          ctx.globalAlpha = ribAlpha * 0.55;
          ctx.strokeStyle = '#D9461F';
          ctx.lineWidth = Math.max(2, unit * 0.012);
          ctx.beginPath();
          const wave = Math.sin(now * 2.2) * unit * 0.025;
          ctx.moveTo(-unit * 0.08 + wave, -H * 0.8);
          ctx.quadraticCurveTo(-unit * 0.02 - wave, -unit * 0.55, -unit * 0.05, -unit * 0.16);
          ctx.stroke();

          ctx.strokeStyle = '#E08B55';
          ctx.lineWidth = Math.max(1.5, unit * 0.008);
          ctx.beginPath();
          ctx.moveTo(unit * 0.11 - wave, -H * 0.8);
          ctx.quadraticCurveTo(unit * 0.04 + wave, -unit * 0.52, unit * 0.07, -unit * 0.16);
          ctx.stroke();
          ctx.restore();
        }

        // ---- Printer back tray ----
        ctx.fillStyle = '#33251D';
        ctx.beginPath();
        ctx.roundRect(-unit * 0.34, -unit * 0.24, unit * 0.68, unit * 0.16, [12, 12, 0, 0]);
        ctx.fill();

        // ---- Printer main chassis ----
        const bodyGrad = ctx.createLinearGradient(0, -unit * 0.16, 0, unit * 0.36);
        bodyGrad.addColorStop(0, '#FDFBF7');
        bodyGrad.addColorStop(0.55, '#EFE7DC');
        bodyGrad.addColorStop(1, '#DDD0C0');
        ctx.fillStyle = bodyGrad;
        ctx.strokeStyle = 'rgba(42, 30, 22, 0.18)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(-unit * 0.52, -unit * 0.16, unit * 1.04, unit * 0.52, 22);
        ctx.fill();
        ctx.stroke();

        // Dark top scanner lid band
        const lidGrad = ctx.createLinearGradient(0, -unit * 0.16, 0, -unit * 0.02);
        lidGrad.addColorStop(0, '#3B2C24');
        lidGrad.addColorStop(1, '#261B15');
        ctx.fillStyle = lidGrad;
        ctx.beginPath();
        ctx.roundRect(-unit * 0.52, -unit * 0.16, unit * 1.04, unit * 0.14, [22, 22, 4, 4]);
        ctx.fill();

        // Control strip + glowing Printango status LED + mini screen
        ctx.fillStyle = '#18110D';
        ctx.beginPath();
        ctx.roundRect(unit * 0.17, -unit * 0.118, unit * 0.26, unit * 0.058, 6);
        ctx.fill();
        ctx.fillStyle = '#4ADE80';
        ctx.beginPath();
        ctx.arc(unit * 0.21, -unit * 0.089, unit * 0.012, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#F3E5D5';
        ctx.font = `700 ${Math.max(8, Math.round(unit * 0.026))}px "Manrope", sans-serif`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText('PRINTANGO', unit * 0.236, -unit * 0.088);

        // Front output slot recess
        ctx.fillStyle = '#1E1510';
        ctx.beginPath();
        ctx.roundRect(-unit * 0.36, unit * 0.08, unit * 0.72, unit * 0.11, 8);
        ctx.fill();

        // Animated laser print-head bar inside slot
        const scan = Math.sin(now * 4.5 + t * 8) * unit * 0.26;
        const laserGlow = ctx.createRadialGradient(
          scan,
          unit * 0.135,
          2,
          scan,
          unit * 0.135,
          unit * 0.12
        );
        laserGlow.addColorStop(0, 'rgba(255, 95, 3, 0.95)');
        laserGlow.addColorStop(1, 'rgba(255, 95, 3, 0)');
        ctx.fillStyle = laserGlow;
        ctx.fillRect(-unit * 0.35, unit * 0.09, unit * 0.7, unit * 0.09);

        // Freshly printed output sheet emerging downward on scroll!
        const outProgress = smooth(seg(t, 4.0, 5.05));
        if (outProgress > 0.01) {
          ctx.save();
          ctx.beginPath();
          ctx.rect(-unit * 0.8, unit * 0.13, unit * 1.6, unit * 1.2);
          ctx.clip();
          const outY = lerp(unit * 0.04, unit * 0.38, outProgress);
          ctx.translate(0, outY);
          ctx.shadowColor = 'rgba(42, 30, 22, 0.2)';
          ctx.shadowBlur = 16;
          ctx.shadowOffsetY = 8;
          drawPrintedSheet(ctx, unit * 0.56, unit * 0.44, '#D9461F', 2);
          ctx.restore();
        }

        // Front logo badge
        ctx.fillStyle = '#3B2C24';
        ctx.font = `800 ${Math.max(9, Math.round(unit * 0.036))}px "Fraunces", Georgia, serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('P·SERIES', 0, unit * 0.285);

        ctx.restore();
      }

      // ============ SPIRAL PAPER & INK VORTEX (4.75 -> 8.30) ============
      const spiralA = smooth(seg(t, 4.7, 5.35));
      if (spiralA > 0.01) {
        const cx = W * 0.5;
        const cy = H * 0.5;
        const spin = (t - 4.7) * 1.45 + now * 0.18;
        const baseR = Math.min(W, H) * lerp(0.08, 0.48, smooth(seg(t, 4.7, 6.94))) * (1 + 0.32 * dive);

        ctx.save();
        ctx.globalAlpha = spiralA;
        ctx.translate(cx, cy);

        // Swirling concentric ink arc rings
        for (let r = 0; r < 5; r++) {
          const rad = baseR * (0.28 + r * 0.22);
          ctx.save();
          ctx.rotate(spin * (r % 2 === 0 ? 0.55 : -0.4) + r * 1.1);
          ctx.strokeStyle =
            r % 2 === 0
              ? `rgba(217, 70, 31, ${0.34 - r * 0.04})`
              : `rgba(139, 94, 60, ${0.26 - r * 0.03})`;
          ctx.lineWidth = Math.max(1.5, 4.5 - r * 0.5);
          ctx.beginPath();
          ctx.arc(0, 0, rad, 0, Math.PI * 1.35);
          ctx.stroke();
          ctx.restore();
        }

        // Orbiting printed PDF sheets fanning out in a 3D-feel spiral
        for (const s of sheetMeta) {
          const a = s.angleOff + spin * 0.82;
          const dist = baseR * s.radScale * (1 + 0.12 * Math.sin(spin + s.i));
          const sx = Math.cos(a) * dist * (portrait ? 0.72 : 1.15);
          const sy = Math.sin(a) * dist * 0.78;
          const depthScale = clamp(0.45 + (s.i / sheetMeta.length) * 0.95);
          const sw = Math.min(W, H) * 0.115 * s.sizeScale * depthScale * (1 + 0.28 * dive);
          const sh = sw * 1.32;

          ctx.save();
          ctx.translate(sx, sy);
          ctx.rotate(a + Math.PI * 0.5 + s.tilt);
          ctx.globalAlpha = spiralA * clamp(0.32 + (s.i / sheetMeta.length) * 0.72);
          ctx.shadowColor = 'rgba(42, 30, 22, 0.2)';
          ctx.shadowBlur = 18 * depthScale;
          ctx.shadowOffsetY = 6;
          drawPrintedSheet(ctx, sw, sh, s.accent, s.i);
          ctx.restore();
        }

        // Big glossy center Printango ink-sphere (echoes Coffee Spiral amber sphere!)
        const orbA = smooth(seg(t, 5.45, 5.95));
        if (orbA > 0.01) {
          const orbR = Math.min(W, H) * lerp(0.05, 0.135, smooth(seg(t, 5.5, 6.2))) * (1 + 0.35 * dive);
          const ox = lerp(0, -W * 0.16, smooth(seg(t, 5.7, 6.25)));
          const oy = lerp(0, -H * 0.12, smooth(seg(t, 5.7, 6.25)));
          ctx.save();
          ctx.globalAlpha = orbA;
          const og = ctx.createRadialGradient(
            ox - orbR * 0.32,
            oy - orbR * 0.35,
            orbR * 0.08,
            ox,
            oy,
            orbR
          );
          og.addColorStop(0, '#FFF4EB');
          og.addColorStop(0.28, '#EE8353');
          og.addColorStop(0.75, '#C94420');
          og.addColorStop(1, '#5D1E10');
          ctx.fillStyle = og;
          ctx.beginPath();
          ctx.arc(ox, oy, orbR, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        ctx.restore();
      }

      // Dive vignette darkening before circle reveal
      if (dive > 0.005) {
        ctx.fillStyle = `rgba(28, 19, 14, ${dive * 0.55})`;
        ctx.fillRect(0, 0, W, H);
      }

      // ============ THREE.JS 3D SPOKE TAGS (6.30 -> 7.30) ============
      const ribVisible = t > 6.28 && t < 7.32 && bars.length > 0;
      const ribAlpha =
        smooth(seg(t, 6.3, 6.42)) * (1 - smooth(seg(t, 6.94, 7.28)));
      ribCanvas.style.opacity = ribVisible ? ribAlpha.toFixed(3) : '0';

      if (ribVisible) {
        const aspect = W / Math.max(1, H);
        camera.fov = portrait ? 50 : 34;
        camera.aspect = aspect;
        camera.updateProjectionMatrix();
        renderer.setSize(W, H, false);

        const sq = portrait ? 0.62 : 1;
        let Z = 1150;
        if (t < 6.62) Z = lerp(2600, 1150, eout(seg(t, 6.32, 6.62)));
        else if (t < 6.94) Z = lerp(1150, 700, seg(t, 6.62, 6.94));
        else Z = lerp(700, 380, seg(t, 6.94, 7.3));

        const tagSpin = (t - 6.6) * 0.35;

        for (const b of bars) {
          const { def, geo, tex } = b;
          const ang = (def.a * Math.PI) / 180 + tagSpin;
          tmpA.set(Math.cos(ang) * sq * def.rf, Math.sin(ang) * def.rf, -Z);
          tmpB.set(
            Math.cos(ang) * sq * def.rn,
            Math.sin(ang) * def.rn,
            -(Z + def.dn)
          );
          tmpD.subVectors(tmpB, tmpA).normalize();
          tmpN.copy(tmpA).add(tmpB).multiplyScalar(-0.5).normalize();
          tmpW.crossVectors(tmpD, tmpN).normalize().multiplyScalar(def.w * 0.5);

          const pos = geo.getAttribute('position') as THREE.BufferAttribute;
          pos.setXYZ(0, tmpA.x + tmpW.x, tmpA.y + tmpW.y, tmpA.z + tmpW.z);
          pos.setXYZ(1, tmpA.x - tmpW.x, tmpA.y - tmpW.y, tmpA.z - tmpW.z);
          pos.setXYZ(2, tmpB.x + tmpW.x, tmpB.y + tmpW.y, tmpB.z + tmpW.z);
          pos.setXYZ(3, tmpB.x - tmpW.x, tmpB.y - tmpW.y, tmpB.z - tmpW.z);
          pos.needsUpdate = true;

          // Keep text always reading left-to-right and upright
          pA.copy(tmpA).project(camera);
          pB.copy(tmpB).project(camera);
          pTop.copy(tmpA).add(tmpW).project(camera);
          pBot.copy(tmpA).sub(tmpW).project(camera);

          const flipX = pB.x < pA.x;
          const flipY = pTop.y < pBot.y;
          tex.repeat.set(flipX ? -1 : 1, flipY ? -1 : 1);
          tex.offset.set(flipX ? 1 : 0, flipY ? 1 : 0);
        }

        renderer.render(scene, camera);
      }

      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      for (const b of bars) {
        b.geo.dispose();
        b.mat.dispose();
        b.tex.dispose();
      }
      renderer.dispose();
    };
  }, [reelRef, introRef]);

  return (
    <>
      <canvas ref={stageCanvasRef} className="cs-film-canvas" aria-hidden="true" />
      <canvas ref={ribCanvasRef} className="cs-rib-canvas" aria-hidden="true" />
    </>
  );
};

export default PrinterScrollStage;
