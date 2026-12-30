import React, { useRef, useState } from 'react';

interface MagnetProps {
  children: React.ReactNode;
  padding?: number;
  strength?: number;
  className?: string;
}

/**
 * Tactile magnetic pull wrapper (React Bits Magnet pattern).
 * Gently attracts its child toward the cursor on desktop while staying completely still on touch.
 */
export const Magnet: React.FC<MagnetProps> = ({
  children,
  padding = 48,
  strength = 0.28,
  className = '',
}) => {
  const ref = useRef<HTMLDivElement | null>(null);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const [active, setActive] = useState(false);

  const handleMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse') return;
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = e.clientX - cx;
    const dy = e.clientY - cy;

    if (Math.abs(dx) < rect.width / 2 + padding && Math.abs(dy) < rect.height / 2 + padding) {
      setActive(true);
      setPos({ x: dx * strength, y: dy * strength });
    } else {
      setActive(false);
      setPos({ x: 0, y: 0 });
    }
  };

  const handleLeave = () => {
    setActive(false);
    setPos({ x: 0, y: 0 });
  };

  return (
    <div
      ref={ref}
      className={className}
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
      style={{ display: 'inline-block', padding: '10px' }}
    >
      <div
        style={{
          transform: `translate3d(${pos.x.toFixed(1)}px, ${pos.y.toFixed(1)}px, 0)`,
          transition: active
            ? 'transform 0.14s cubic-bezier(0.22, 1, 0.36, 1)'
            : 'transform 0.48s cubic-bezier(0.22, 1.4, 0.36, 1)',
          willChange: 'transform',
        }}
      >
        {children}
      </div>
    </div>
  );
};

export default Magnet;
