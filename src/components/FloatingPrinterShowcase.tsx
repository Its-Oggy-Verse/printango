import React, { useEffect, useRef } from 'react';
import gsap from 'gsap';

interface FloatingDocSpec {
  id: number;
  label: string;
  tag: string;
  x: string;
  y: string;
  rot: number;
  scale: number;
  floatY: number;
  floatDur: number;
  delay: number;
  accent: string;
}

const FLOATING_DOCS: FloatingDocSpec[] = [
  {
    id: 1,
    label: 'LAB.PDF',
    tag: 'A4 · B&W',
    x: '8%',
    y: '14%',
    rot: -14,
    scale: 0.96,
    floatY: -16,
    floatDur: 3.6,
    delay: 0,
    accent: '#d4161b',
  },
  {
    id: 2,
    label: 'NOTES.PDF',
    tag: 'DUPLEX',
    x: '24%',
    y: '4%',
    rot: 8,
    scale: 0.84,
    floatY: -12,
    floatDur: 4.1,
    delay: 0.4,
    accent: '#2468a0',
  },
  {
    id: 3,
    label: 'REPORT.DOC',
    tag: 'SPIRAL',
    x: '72%',
    y: '6%',
    rot: -9,
    scale: 0.88,
    floatY: -15,
    floatDur: 3.8,
    delay: 0.2,
    accent: '#d4161b',
  },
  {
    id: 4,
    label: 'SLIDES.PDF',
    tag: 'COLOR',
    x: '84%',
    y: '26%',
    rot: 15,
    scale: 0.98,
    floatY: -18,
    floatDur: 3.4,
    delay: 0.6,
    accent: '#2468a0',
  },
  {
    id: 5,
    label: 'THESIS.PDF',
    tag: 'BOUND',
    x: '11%',
    y: '58%',
    rot: -10,
    scale: 0.9,
    floatY: -14,
    floatDur: 4.3,
    delay: 0.8,
    accent: '#122336',
  },
  {
    id: 6,
    label: 'ASSIGN.PDF',
    tag: 'READY',
    x: '78%',
    y: '62%',
    rot: 11,
    scale: 0.92,
    floatY: -15,
    floatDur: 3.9,
    delay: 0.3,
    accent: '#d4161b',
  },
];

export const FloatingPrinterShowcase: React.FC = () => {
  const stageRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) return;

    const ctx = gsap.context(() => {
      // Gentle levitation for each 2D floating document
      gsap.utils.toArray<HTMLElement>('.rp-doc-sheet').forEach((el, idx) => {
        const spec = FLOATING_DOCS[idx];
        if (!spec) return;
        gsap.to(el, {
          y: spec.floatY,
          rotation: spec.rot + (idx % 2 === 0 ? 4 : -4),
          duration: spec.floatDur,
          delay: spec.delay,
          repeat: -1,
          yoyo: true,
          ease: 'sine.inOut',
        });
      });

      // Printed sheet sliding smoothly out of the 2D printer output tray
      gsap.fromTo(
        '.rp-printer-out-sheet',
        { y: -14, opacity: 0.85 },
        {
          y: 12,
          opacity: 1,
          duration: 2.6,
          repeat: -1,
          yoyo: true,
          ease: 'power1.inOut',
        }
      );

      // Subtle breathing float on the central 2D printer
      gsap.to('.rp-printer-svg-wrap', {
        y: -6,
        duration: 3.2,
        repeat: -1,
        yoyo: true,
        ease: 'sine.inOut',
      });
    }, stage);

    // Subtle 2D pointer parallax across the floating documents
    const docs = Array.from(stage.querySelectorAll<HTMLElement>('.rp-doc-sheet'));
    const xSetters = docs.map((d) =>
      gsap.quickTo(d, 'x', { duration: 0.55, ease: 'power3.out' })
    );

    const onMove = (e: PointerEvent) => {
      const rect = stage.getBoundingClientRect();
      const nx = (e.clientX - rect.left) / Math.max(1, rect.width) - 0.5;
      docs.forEach((_, idx) => {
        const depth = (idx % 3) * 7 + 8;
        xSetters[idx]?.(nx * depth * (idx % 2 === 0 ? 1 : -1));
      });
    };

    const onLeave = () => {
      xSetters.forEach((fn) => fn(0));
    };

    stage.addEventListener('pointermove', onMove, { passive: true });
    stage.addEventListener('pointerleave', onLeave);

    return () => {
      stage.removeEventListener('pointermove', onMove);
      stage.removeEventListener('pointerleave', onLeave);
      ctx.revert();
    };
  }, []);

  return (
    <div
      ref={stageRef}
      className="rp-printer-stage"
      aria-label="2D Printango printer with floating documents"
    >
      {/* Floating 2D illustrated documents orbiting the printer */}
      {FLOATING_DOCS.map((doc) => (
        <div
          key={doc.id}
          className="rp-doc-sheet"
          style={{
            left: doc.x,
            top: doc.y,
            transform: `rotate(${doc.rot}deg) scale(${doc.scale})`,
          }}
          aria-hidden="true"
        >
          <div className="rp-doc-head">
            <span className="rp-doc-dot" style={{ background: doc.accent }} />
            <span className="rp-doc-name">{doc.label}</span>
          </div>
          <div className="rp-doc-lines">
            <span style={{ width: '88%' }} />
            <span style={{ width: '72%' }} />
            <span style={{ width: '94%' }} />
            <span style={{ width: '60%' }} />
          </div>
          <span className="rp-doc-tag">{doc.tag}</span>
        </div>
      ))}

      {/* Clean Editorial 2D Vector Printer Illustration (no boxed frame) */}
      <div className="rp-printer-svg-wrap">
        <svg
          className="rp-printer-svg"
          viewBox="0 0 360 280"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          role="img"
          aria-label="Printango campus printer"
        >
          {/* Soft ground shadow */}
          <ellipse cx="180" cy="248" rx="116" ry="14" fill="rgba(18, 35, 54, 0.14)" />

          {/* Rear paper input tray */}
          <path
            d="M112 96 L124 44 C126 36 132 32 140 32 L220 32 C228 32 234 36 236 44 L248 96 Z"
            fill="#1b3047"
            stroke="#122336"
            strokeWidth="3"
          />
          {/* Blank A4 sheet loaded in top tray */}
          <rect
            x="134"
            y="42"
            width="92"
            height="62"
            rx="5"
            fill="#ffffff"
            stroke="#122336"
            strokeWidth="2.5"
          />
          <line x1="148" y1="58" x2="206" y2="58" stroke="#d4161b" strokeWidth="3" strokeLinecap="round" />
          <line x1="148" y1="70" x2="212" y2="70" stroke="#9db8cf" strokeWidth="2.5" strokeLinecap="round" />
          <line x1="148" y1="81" x2="196" y2="81" stroke="#9db8cf" strokeWidth="2.5" strokeLinecap="round" />

          {/* Main 2D Printer Chassis */}
          <rect
            x="64"
            y="94"
            width="232"
            height="104"
            rx="20"
            fill="#142538"
            stroke="#0d1b2a"
            strokeWidth="3.5"
          />
          {/* Top frosted highlight rim */}
          <rect
            x="76"
            y="102"
            width="208"
            height="14"
            rx="7"
            fill="#233d59"
          />

          {/* Signature Printango Crimson Accent Bar */}
          <rect x="66" y="138" width="228" height="6" fill="#d4161b" />

          {/* Front Status Panel & LEDs */}
          <rect
            x="224"
            y="112"
            width="54"
            height="18"
            rx="6"
            fill="#0b1520"
            stroke="#365573"
            strokeWidth="1.5"
          />
          <circle cx="236" cy="121" r="3.5" fill="#38bdf8" />
          <circle cx="249" cy="121" r="3.5" fill="#d4161b" />
          <rect x="258" y="118.5" width="12" height="5" rx="2.5" fill="#7da4c4" />

          {/* Printango wordmark badge on chassis */}
          <text
            x="88"
            y="126"
            fill="#ffffff"
            fontFamily="Arial Black, sans-serif"
            fontWeight="900"
            fontSize="14"
            letterSpacing="-0.5"
          >
            <tspan fill="#ef4444">Prin</tspan>
            <tspan fill="#dbeafe">tango</tspan>
          </text>

          {/* Output slot cavity */}
          <rect
            x="104"
            y="158"
            width="152"
            height="24"
            rx="6"
            fill="#09131d"
          />

          {/* Animated printed document emerging from output tray */}
          <g className="rp-printer-out-sheet">
            <path
              d="M118 166 L242 166 L252 234 C252.5 237 250 240 247 240 L113 240 C110 240 107.5 237 108 234 Z"
              fill="#ffffff"
              stroke="#122336"
              strokeWidth="2.8"
              strokeLinejoin="round"
            />
            {/* Printed content lines on emerging sheet */}
            <rect x="130" y="182" width="44" height="5" rx="2.5" fill="#d4161b" />
            <rect x="130" y="195" width="98" height="4" rx="2" fill="#8caac4" />
            <rect x="130" y="206" width="84" height="4" rx="2" fill="#b4cce0" />
            <rect x="130" y="217" width="92" height="4" rx="2" fill="#b4cce0" />
            {/* Tiny snowflake stamp on printed sheet */}
            <circle cx="222" cy="184" r="6" fill="#e0f2fe" stroke="#2468a0" strokeWidth="1.5" />
          </g>

          {/* Printer feet */}
          <rect x="86" y="198" width="28" height="10" rx="4" fill="#0d1b2a" />
          <rect x="246" y="198" width="28" height="10" rx="4" fill="#0d1b2a" />
        </svg>
      </div>
    </div>
  );
};

export default FloatingPrinterShowcase;
