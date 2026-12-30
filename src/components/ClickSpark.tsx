import React, { useEffect, useRef } from 'react';

interface Spark {
  x: number;
  y: number;
  angle: number;
  startTime: number;
  color: string;
}

interface ClickSparkProps {
  colors?: string[];
  sparkSize?: number;
  sparkRadius?: number;
  sparkCount?: number;
  duration?: number;
}

/**
 * Lightweight tactile spark burst on click/tap (React Bits ClickSpark pattern).
 * Uses a single idle-zero fixed canvas overlay with pointer-events: none.
 */
export const ClickSpark: React.FC<ClickSparkProps> = ({
  colors = ['#2cb7f0', '#d9161b', '#f59e0b', '#12263c'],
  sparkSize = 9,
  sparkRadius = 26,
  sparkCount = 8,
  duration = 420,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    if (reduced) return;

    let sparks: Spark[] = [];
    let raf = 0;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(window.innerWidth * dpr);
      canvas.height = Math.round(window.innerHeight * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const draw = (now: number) => {
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

      sparks = sparks.filter((sp) => {
        const elapsed = now - sp.startTime;
        if (elapsed >= duration) return false;
        const progress = elapsed / duration;
        const eased = progress * (2 - progress);
        const dist = eased * sparkRadius;
        const len = sparkSize * (1 - eased);

        const x1 = sp.x + dist * Math.cos(sp.angle);
        const y1 = sp.y + dist * Math.sin(sp.angle);
        const x2 = sp.x + (dist + len) * Math.cos(sp.angle);
        const y2 = sp.y + (dist + len) * Math.sin(sp.angle);

        ctx.strokeStyle = sp.color;
        ctx.globalAlpha = 1 - progress;
        ctx.lineWidth = 2.2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
        return true;
      });

      ctx.globalAlpha = 1;
      if (sparks.length > 0) {
        raf = window.requestAnimationFrame(draw);
      } else {
        raf = 0;
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      const now = performance.now();
      for (let i = 0; i < sparkCount; i++) {
        sparks.push({
          x: e.clientX,
          y: e.clientY,
          angle: (2 * Math.PI * i) / sparkCount + (Math.random() - 0.5) * 0.25,
          startTime: now,
          color: colors[i % colors.length],
        });
      }
      if (!raf) raf = window.requestAnimationFrame(draw);
    };

    resize();
    window.addEventListener('resize', resize);
    window.addEventListener('pointerdown', onPointerDown, { passive: true });

    return () => {
      if (raf) window.cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointerdown', onPointerDown);
    };
  }, [colors, sparkSize, sparkRadius, sparkCount, duration]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      style={{
        position: 'fixed',
        inset: 0,
        width: '100vw',
        height: '100vh',
        pointerEvents: 'none',
        zIndex: 120,
      }}
    />
  );
};

export default ClickSpark;
