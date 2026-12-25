import React, { useEffect, useRef } from 'react';

interface LogoFlake {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  rot: number;
  vRot: number;
  life: number;
  maxLife: number;
  crystal: boolean;
}

function drawCrystal(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  rot: number,
  alpha: number
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.globalAlpha = alpha;
  ctx.lineCap = 'round';

  for (let i = 0; i < 6; i++) {
    ctx.rotate(Math.PI / 3);
    ctx.strokeStyle = 'rgba(42, 108, 164, 0.72)';
    ctx.lineWidth = Math.max(0.9, r * 0.22);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -r);
    ctx.stroke();

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(0.6, r * 0.12);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -r * 0.9);
    ctx.stroke();
  }

  ctx.beginPath();
  ctx.arc(0, 0, Math.max(0.9, r * 0.22), 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.restore();
}

export const SnowyLogoEffect: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const parent = canvas.parentElement;
    if (!parent) return;

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let width = 1;
    let height = 1;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const flakes: LogoFlake[] = [];

    const spawn = (x: number, y: number, burst: boolean) => {
      const ang = burst ? Math.random() * Math.PI * 2 : Math.PI * 0.5 + (Math.random() - 0.5) * 0.8;
      const spd = burst ? 24 + Math.random() * 48 : 8 + Math.random() * 14;
      flakes.push({
        x,
        y,
        vx: Math.cos(ang) * spd + (burst ? 0 : (Math.random() - 0.5) * 8),
        vy: burst ? Math.sin(ang) * spd - 10 : Math.abs(Math.sin(ang)) * spd,
        r: burst ? 3.5 + Math.random() * 4.5 : 2 + Math.random() * 3.4,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 2.4,
        life: 0,
        maxLife: burst ? 0.65 + Math.random() * 0.45 : 1.1 + Math.random() * 0.8,
        crystal: burst || Math.random() < 0.45,
      });
      if (flakes.length > 52) flakes.shift();
    };

    const onEnter = () => {
      if (reducedMotion) return;
      for (let i = 0; i < 8; i++) {
        spawn(
          width * (0.2 + Math.random() * 0.6),
          height * (0.3 + Math.random() * 0.4),
          true
        );
      }
    };

    const onMove = (e: PointerEvent) => {
      if (reducedMotion || Math.random() > 0.35) return;
      const rect = canvas.getBoundingClientRect();
      spawn(e.clientX - rect.left, e.clientY - rect.top, true);
    };

    const onClick = (e: MouseEvent) => {
      if (reducedMotion) return;
      const rect = canvas.getBoundingClientRect();
      const cx = e.clientX - rect.left;
      const cy = e.clientY - rect.top;
      for (let i = 0; i < 14; i++) {
        spawn(cx + (Math.random() - 0.5) * 16, cy + (Math.random() - 0.5) * 10, true);
      }
    };

    parent.addEventListener('pointerenter', onEnter);
    parent.addEventListener('pointermove', onMove, { passive: true });
    parent.addEventListener('click', onClick);

    let raf = 0;
    let last = performance.now();
    let ambientTimer = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.004, (now - last) / 1000));
      last = now;

      if (!document.hidden) {
        ctx.clearRect(0, 0, width, height);

        if (!reducedMotion) {
          ambientTimer += dt;
          if (ambientTimer > 0.18) {
            ambientTimer = 0;
            // Gentle frost dust & tiny snowflakes drifting softly off the Printango letters
            spawn(
              width * (0.18 + Math.random() * 0.64),
              height * (0.28 + Math.random() * 0.28),
              false
            );
          }
        }

        for (let i = flakes.length - 1; i >= 0; i--) {
          const f = flakes[i];
          f.life += dt;
          if (f.life >= f.maxLife) {
            flakes.splice(i, 1);
            continue;
          }
          f.x += f.vx * dt;
          f.y += f.vy * dt;
          f.vy += 12 * dt;
          f.rot += f.vRot * dt;

          const p = f.life / f.maxLife;
          const fade = p < 0.2 ? p / 0.2 : 1 - (p - 0.2) / 0.8;

          if (f.crystal) {
            drawCrystal(ctx, f.x, f.y, f.r, f.rot, fade * 0.9);
          } else {
            ctx.save();
            ctx.globalAlpha = fade * 0.85;
            ctx.beginPath();
            ctx.arc(f.x, f.y, f.r * 0.55, 0, Math.PI * 2);
            ctx.fillStyle = '#ffffff';
            ctx.shadowColor = 'rgba(56, 189, 248, 0.7)';
            ctx.shadowBlur = 4;
            ctx.fill();
            ctx.restore();
          }
        }
      }

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      parent.removeEventListener('pointerenter', onEnter);
      parent.removeEventListener('pointermove', onMove);
      parent.removeEventListener('click', onClick);
    };
  }, []);

  return <canvas ref={canvasRef} className="rp-snow-brand-canvas" aria-hidden="true" />;
};

export default SnowyLogoEffect;
