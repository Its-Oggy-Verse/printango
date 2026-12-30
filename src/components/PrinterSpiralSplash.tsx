import React, { useEffect, useRef } from 'react';

interface PrinterSpiralSplashProps {
  onRevealStart: () => void;
  onComplete: () => void;
}

const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const seg = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
const smooth = (x: number) => x * x * (3 - 2 * x);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

const KNOTS: Array<[number, number]> = [
  [1.16, 0.157],
  [1.24, 0.383],
  [1.32, 0.436],
  [1.40, 0.523],
  [1.48, 0.575],
  [1.56, 0.784],
  [1.64, 0.871],
  [1.80, 1.08],
  [2.05, 1.40],
];

function evalRingShare(t: number): number {
  if (t <= KNOTS[0][0]) return KNOTS[0][1];
  for (let i = 0; i < KNOTS.length - 1; i++) {
    const [t0, v0] = KNOTS[i];
    const [t1, v1] = KNOTS[i + 1];
    if (t <= t1) return lerp(v0, v1, seg(t, t0, t1));
  }
  return KNOTS[KNOTS.length - 1][1];
}

// Seeded LCG (seed 7) matching coffee-spiral-scroll
function createRng(seed = 7) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

export const PrinterSpiralSplash: React.FC<PrinterSpiralSplashProps> = ({
  onRevealStart,
  onComplete,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const revealedRef = useRef(false);

  useEffect(() => {
    const reduced =
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    if (reduced || window.scrollY > 20) {
      onRevealStart();
      onComplete();
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      onRevealStart();
      onComplete();
      return;
    }

    document.documentElement.classList.add('splash-lock');
    const rnd = createRng(7);

    // Pre-generate deterministic tail & ring ink droplets
    const tailDrops = Array.from({ length: 12 }, () => ({
      u: rnd() * 1.4,
      v: 0.3 + rnd() * 0.7,
      s: 0.05 + rnd() * 0.08,
      j: rnd() - 0.5,
    }));
    const ringDrops = Array.from({ length: 34 }, () => ({
      a: rnd() * Math.PI * 2,
      v: 0.25 + rnd() * 0.6,
      s: 0.06 + rnd() * 0.12,
      d: rnd() * 0.25,
    }));

    const PHI0 = -Math.PI / 2 - 0.7;
    const UEND = 3.05 * Math.PI + 0.4;
    const U0_BASE = -1.2;

    let rafId = 0;
    let startTs = 0;
    let bgCleared = false;

    const drawBlob = (
      x: number,
      y: number,
      s: number,
      ang: number,
      alpha: number
    ) => {
      if (s <= 0.3 || alpha <= 0.01) return;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(x, y);
      ctx.rotate(ang);
      ctx.fillStyle = '#D9532F';
      ctx.beginPath();
      ctx.ellipse(0, 0, s * 1.35, s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 236, 224, 0.88)';
      ctx.beginPath();
      ctx.arc(-0.3 * s, -0.32 * s, Math.max(0.6, 0.28 * s), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    const drawGlossyBand = (
      pts: Array<{ x: number; y: number; nx: number; ny: number; w: number }>,
      closed: boolean,
      maxW: number,
      alpha: number
    ) => {
      if (pts.length < 3 || alpha <= 0.01) return;
      const bands: Array<[number, number, string, number]> = [
        [1.0, 0, '#7A2512', 0.34 * maxW],
        [0.86, -0.03, '#C94420', 0],
        [0.5, -0.1, '#EE8353', 0],
        [0.14, -0.24, 'rgba(255, 240, 228, 0.94)', 0],
      ];

      ctx.save();
      ctx.globalAlpha = alpha;
      for (const [scale, shift, color, blur] of bands) {
        ctx.beginPath();
        for (let i = 0; i < pts.length; i++) {
          const p = pts[i];
          const off = p.w * 0.5 * scale + shift * p.w;
          const px = p.x + p.nx * off;
          const py = p.y + p.ny * off;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        if (closed) ctx.closePath();
        for (let i = pts.length - 1; i >= 0; i--) {
          const p = pts[i];
          const off = -p.w * 0.5 * scale + shift * p.w;
          const px = p.x + p.nx * off;
          const py = p.y + p.ny * off;
          if (closed && i === pts.length - 1) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fillStyle = color;
        if (blur > 0) {
          ctx.shadowColor = 'rgba(0,0,0,0.35)';
          ctx.shadowBlur = blur;
        } else {
          ctx.shadowBlur = 0;
        }
        ctx.fill(closed ? 'evenodd' : 'nonzero');
      }
      ctx.restore();
    };

    // Tiny miniature crisp page icon inside the center ink drop
    const drawMiniPrintedPage = (cx: number, cy: number, Rd: number) => {
      const pw = Rd * 0.72;
      const ph = Rd * 0.94;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-0.08);
      ctx.fillStyle = 'rgba(255, 250, 245, 0.95)';
      ctx.beginPath();
      ctx.roundRect(-pw / 2, -ph / 2, pw, ph, Rd * 0.08);
      ctx.fill();
      // Header bar (Printango red)
      ctx.fillStyle = '#D9461F';
      ctx.fillRect(-pw * 0.34, -ph * 0.34, pw * 0.68, ph * 0.14);
      // Simulated printed lines
      ctx.fillStyle = '#3B2C24';
      ctx.globalAlpha = 0.68;
      for (let i = 0; i < 4; i++) {
        const lw = i === 3 ? pw * 0.44 : pw * 0.68;
        ctx.fillRect(-pw * 0.34, -ph * 0.08 + i * ph * 0.125, lw, ph * 0.055);
      }
      ctx.restore();
    };

    const render = (now: number) => {
      if (!startTs) startTs = now;
      const t = (now - startTs) / 1000;

      if (!bgCleared) {
        canvas.style.background = 'transparent';
        bgCleared = true;
      }

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const W = window.innerWidth;
      const H = window.innerHeight;
      if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) {
        canvas.width = Math.round(W * dpr);
        canvas.height = Math.round(H * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);

      const cx = W / 2;
      const cy = H / 2;
      const diag = Math.hypot(W, H) / 2;
      const Rd = Math.min(Math.max(W * 0.06, Math.min(W, H) * 0.09), Math.min(W, H) * 0.11);

      const R = t < 1.16 ? 1.5 * Rd : Math.max(1.5 * Rd, evalRingShare(t) * diag);
      const ringW =
        t < 1.16
          ? 0
          : lerp(0.5 * Rd, diag * lerp(0.12, 0.19, seg(t, 1.24, 1.9)), seg(t, 1.16, 1.24));
      const S = R / (1.5 * Rd);

      if (t > 1.16 && !revealedRef.current) {
        revealedRef.current = true;
        onRevealStart();
      }

      // 1. Dark backdrop with radial vignette and cutout hole revealing page
      const bgA = 1 - smooth(seg(t, 1.22, 1.55));
      if (bgA > 0.005) {
        ctx.save();
        ctx.fillStyle = '#1B1410';
        ctx.fillRect(0, 0, W, H);
        const vig = ctx.createRadialGradient(cx, cy, 0.3 * diag, cx, cy, diag);
        vig.addColorStop(0, 'rgba(0,0,0,0)');
        vig.addColorStop(1, 'rgba(0,0,0,0.38)');
        ctx.fillStyle = vig;
        ctx.fillRect(0, 0, W, H);

        if (t >= 1.16) {
          const cutR = Math.max(0, R - ringW * 0.3);
          ctx.globalCompositeOperation = 'destination-out';
          ctx.fillStyle = '#000';
          ctx.beginPath();
          ctx.arc(cx, cy, cutR, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalCompositeOperation = 'destination-out';
        ctx.fillStyle = `rgba(0,0,0,${1 - bgA})`;
        ctx.fillRect(0, 0, W, H);
        ctx.restore();
      }

      // 2. Central glossy Printango ink drop holding a crisp printed page
      const dropA = smooth(seg(t, 0, 0.25)) * (1 - smooth(seg(t, 1.16, 1.26)));
      if (dropA > 0.01) {
        ctx.save();
        ctx.globalAlpha = dropA;
        if (t < 0.25) {
          ctx.filter = `blur(${((1 - t / 0.25) * 9).toFixed(2)}px)`;
        }
        ctx.beginPath();
        ctx.arc(cx, cy, Rd, 0, Math.PI * 2);
        ctx.clip();

        ctx.fillStyle = '#C94420';
        ctx.fillRect(cx - Rd, cy - Rd, Rd * 2, Rd * 2);

        drawMiniPrintedPage(cx, cy, Rd);

        const shade = ctx.createRadialGradient(
          cx - 0.3 * Rd,
          cy - 0.35 * Rd,
          0.1 * Rd,
          cx,
          cy,
          Rd
        );
        shade.addColorStop(0, 'rgba(255, 214, 185, 0.28)');
        shade.addColorStop(0.75, 'rgba(217, 70, 31, 0.25)');
        shade.addColorStop(1, 'rgba(92, 26, 12, 0.68)');
        ctx.fillStyle = shade;
        ctx.fillRect(cx - Rd, cy - Rd, Rd * 2, Rd * 2);
        ctx.restore();

        // Crisp rim highlight
        ctx.save();
        ctx.globalAlpha = dropA * 0.85;
        ctx.strokeStyle = 'rgba(255, 232, 214, 0.72)';
        ctx.lineWidth = Math.max(1, 0.04 * Rd);
        ctx.beginPath();
        ctx.arc(cx, cy, Rd * 0.94, 0.95 * Math.PI, 1.6 * Math.PI);
        ctx.stroke();
        ctx.restore();
      }

      // 3. Glossy ink spiral stream
      const spA = 1 - smooth(seg(t, 1.24, 1.5));
      if (spA > 0.01) {
        const spR = (u: number) => Rd * (1.45 + 3.4 * Math.exp(-u / 1.5)) * S;
        const thick = 1 + 0.55 * seg(t, 1.0, 1.2);
        const spW = (u: number) =>
          Rd *
          (0.16 + 0.4 * smooth(clamp((u - 0.8 * Math.PI - 0.4) / (1.6 * Math.PI)))) *
          thick *
          Math.pow(S, 0.55);

        let head = U0_BASE;
        if (t > 0.42 && t <= 0.52) head = lerp(U0_BASE, 0, seg(t, 0.42, 0.52));
        else if (t > 0.52) head = UEND * Math.pow(seg(t, 0.52, 1.18), 1.1);

        const tailU = lerp(U0_BASE, 1.1 * Math.PI + 0.4, smooth(seg(t, 0.95, 1.35)));
        const span = head - tailU;
        if (span > 0.08) {
          const steps = Math.max(12, Math.ceil(span / 0.032));
          const raw: Array<{ x: number; y: number; w: number }> = [];
          let maxW = 0;
          for (let i = 0; i <= steps; i++) {
            const u = tailU + (span * i) / steps;
            const phi = PHI0 - u;
            const rr = spR(u);
            const x = cx + Math.cos(phi) * rr;
            const y = cy + Math.sin(phi) * rr;
            const tailTaper = tailU > U0_BASE + 0.01 ? smooth(clamp((u - tailU) / 0.5)) : 1;
            const headTaper = 0.75 + 0.25 * smooth(clamp((head - u) / 0.25));
            const w = spW(u) * Math.max(0.35, tailTaper * headTaper);
            if (w > maxW) maxW = w;
            raw.push({ x, y, w });
          }

          const pts = raw.map((p, i) => {
            const prev = raw[Math.max(0, i - 1)];
            const next = raw[Math.min(raw.length - 1, i + 1)];
            const dx = next.x - prev.x;
            const dy = next.y - prev.y;
            const len = Math.hypot(dx, dy) || 1;
            return { x: p.x, y: p.y, w: p.w, nx: -dy / len, ny: dx / len };
          });

          drawGlossyBand(pts, false, maxW, spA);
          const hp = pts[pts.length - 1];
          drawBlob(hp.x, hp.y, hp.w * 0.52, Math.atan2(hp.ny, hp.nx), spA);
        }
      }

      // 4. Tail ink drops peeling off
      if (t >= 0.95 && t <= 1.55) {
        const k = seg(t, 0.95, 1.5);
        for (const d of tailDrops) {
          const ang = PHI0 - d.u + 0.3 * d.j;
          const rr = Rd * (1.45 + 3.4 * Math.exp(-d.u / 1.5)) * S + Rd * d.v * 2.5 * k;
          const x = cx + Math.cos(ang) * rr;
          const y = cy + Math.sin(ang) * rr + 1.6 * Rd * k * k;
          drawBlob(x, y, Rd * d.s * (1 - 0.6 * k), ang, 1 - k * 0.85);
        }
      }

      // 5. Bursting ring
      if (t >= 1.12) {
        const ringA = smooth(seg(t, 1.12, 1.16));
        const samples = 140;
        const basePts: Array<{ x: number; y: number; w: number }> = [];
        let maxW = 0;
        for (let i = 0; i < samples; i++) {
          const phi = (i / samples) * Math.PI * 2;
          const rr = R * (1 + 0.05 * Math.sin(3 * phi + 5 * t) + 0.025 * Math.sin(5 * phi - 3.2 * t));
          const w = Math.max(0.5 * Rd, ringW) * (1 + 0.22 * Math.sin(2 * phi + 1.3 + 2 * t));
          if (w > maxW) maxW = w;
          basePts.push({ x: cx + Math.cos(phi) * rr, y: cy + Math.sin(phi) * rr, w });
        }
        const pts = basePts.map((p, i) => {
          const prev = basePts[(i - 1 + samples) % samples];
          const next = basePts[(i + 1) % samples];
          const dx = next.x - prev.x;
          const dy = next.y - prev.y;
          const len = Math.hypot(dx, dy) || 1;
          return { x: p.x, y: p.y, w: p.w, nx: -dy / len, ny: dx / len };
        });
        drawGlossyBand(pts, true, maxW, ringA);
      }

      // 6. Flying ink droplets from ring burst
      if (t >= 1.18) {
        for (const d of ringDrops) {
          const k = clamp((t - 1.2 - 0.5 * d.d) / 0.7);
          if (k <= 0 || k >= 1) continue;
          const rr = R + ringW * 0.5 + diag * d.v * k * 0.6;
          const x = cx + Math.cos(d.a) * rr;
          const y = cy + Math.sin(d.a) * rr;
          drawBlob(x, y, Rd * d.s * (1 - 0.5 * k) * Math.pow(S, 0.3), d.a, 1 - k * 0.9);
        }
      }

      if (t < 2.08) {
        rafId = requestAnimationFrame(render);
      } else {
        document.documentElement.classList.remove('splash-lock');
        onComplete();
      }
    };

    rafId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(rafId);
      document.documentElement.classList.remove('splash-lock');
    };
  }, [onRevealStart, onComplete]);

  return (
    <canvas
      ref={canvasRef}
      id="splash"
      aria-hidden="true"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 100,
        pointerEvents: 'none',
        background: '#1B1410',
        width: '100vw',
        height: '100vh',
      }}
    />
  );
};

export default PrinterSpiralSplash;
