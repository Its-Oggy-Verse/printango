import React, { useEffect, useRef } from 'react';

interface InteractiveDotGridProps {
  className?: string;
  gap?: number;
  dotRadius?: number;
  baseColor?: string;
  activeColor?: string;
  proximity?: number;
}

/**
 * Lightweight, mobile-smooth precision dot grid canvas (Printango cyan/navy print-sheet aesthetic).
 * Reacts subtly to desktop pointer movement and stays crisp/static on touch or reduced-motion devices.
 */
export const InteractiveDotGrid: React.FC<InteractiveDotGridProps> = ({
  className = '',
  gap = 26,
  dotRadius = 1.6,
  baseColor = 'rgba(18, 38, 60, 0.14)',
  activeColor = 'rgba(44, 183, 240, 0.85)',
  proximity = 140,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    const isFinePointer = window.matchMedia?.('(pointer: fine)').matches ?? false;

    let width = 0;
    let height = 0;
    let dpr = 1;
    let raf = 0;
    let px = -9999;
    let py = -9999;

    const draw = () => {
      raf = 0;
      ctx.clearRect(0, 0, width, height);

      const cols = Math.floor(width / gap);
      const rows = Math.floor(height / gap);
      const offsetX = (width - cols * gap) / 2;
      const offsetY = (height - rows * gap) / 2;
      const proxSq = proximity * proximity;

      for (let r = 0; r <= rows; r++) {
        const by = offsetY + r * gap;
        for (let c = 0; c <= cols; c++) {
          const bx = offsetX + c * gap;
          let x = bx;
          let y = by;
          let rad = dotRadius;
          let useActive = false;

          if (isFinePointer && !reduced && px > -500) {
            const dx = bx - px;
            const dy = by - py;
            const dSq = dx * dx + dy * dy;
            if (dSq < proxSq) {
              const dist = Math.sqrt(dSq);
              const t = 1 - dist / proximity;
              const push = t * t * 7;
              if (dist > 0.001) {
                x += (dx / dist) * push;
                y += (dy / dist) * push;
              }
              rad = dotRadius + t * 2.1;
              useActive = t > 0.18;
            }
          }

          ctx.beginPath();
          ctx.arc(x, y, rad, 0, Math.PI * 2);
          ctx.fillStyle = useActive ? activeColor : baseColor;
          ctx.fill();
        }
      }
    };

    const schedule = () => {
      if (!raf) raf = window.requestAnimationFrame(draw);
    };

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      width = Math.max(1, parent.clientWidth);
      height = Math.max(1, parent.clientHeight);
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      schedule();
    };

    const onMove = (e: PointerEvent) => {
      if (!isFinePointer || reduced) return;
      const rect = canvas.getBoundingClientRect();
      px = e.clientX - rect.left;
      py = e.clientY - rect.top;
      schedule();
    };

    const onLeave = () => {
      px = -9999;
      py = -9999;
      schedule();
    };

    const ro = new ResizeObserver(resize);
    if (canvas.parentElement) ro.observe(canvas.parentElement);

    const parent = canvas.parentElement;
    parent?.addEventListener('pointermove', onMove, { passive: true });
    parent?.addEventListener('pointerleave', onLeave, { passive: true });
    resize();

    return () => {
      if (raf) window.cancelAnimationFrame(raf);
      ro.disconnect();
      parent?.removeEventListener('pointermove', onMove);
      parent?.removeEventListener('pointerleave', onLeave);
    };
  }, [gap, dotRadius, baseColor, activeColor, proximity]);

  return (
    <canvas
      ref={canvasRef}
      className={className}
      aria-hidden="true"
      style={{
        position: 'absolute',
        inset: 0,
        width: '100%',
        height: '100%',
        pointerEvents: 'none',
      }}
    />
  );
};

export default InteractiveDotGrid;
