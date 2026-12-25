import React, { useCallback, useEffect, useRef } from 'react';
import gsap from 'gsap';
import {
  sfxBlink,
  sfxFrostRipple,
  sfxLogoPop,
  sfxMorphSwish,
  sfxPaperFlick,
  sfxPeelWhoosh,
  sfxPenguinBoop,
  sfxPrintTicks,
  sfxScanline,
  sfxShimmer,
  sfxSnowflakeChime,
  sfxSparkles,
  sfxStretch,
} from '../introSfx';
import './IntroPreviews.css';
import type { IntroPreviewProps } from './BellySlideIntro';

const SNOW_DOTS = [
  { left: '8%', size: 6, dur: 6.5, delay: 0.1 },
  { left: '23%', size: 7, dur: 7.9, delay: 0.8 },
  { left: '42%', size: 5, dur: 7.2, delay: 0.5 },
  { left: '61%', size: 8, dur: 7.5, delay: 1.3 },
  { left: '79%', size: 6, dur: 6.8, delay: 0.6 },
  { left: '92%', size: 6, dur: 8.1, delay: 1.1 },
];

export const SnowflakeMorphIntro: React.FC<IntroPreviewProps> = ({
  onComplete,
  embedded = false,
  muted = false,
}) => {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const doneRef = useRef(false);

  const finish = useCallback(() => {
    if (doneRef.current) return;
    doneRef.current = true;
    onComplete?.();
  }, [onComplete]);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    doneRef.current = false;

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ onComplete: finish });

      gsap.set('.sm-flake-hero', { scale: 0.1, rotation: -120, opacity: 0, transformOrigin: 'center center' });
      gsap.set('.sm-orbit', { rotation: 0, opacity: 0, transformOrigin: '410px 196px' });
      gsap.set('.sm-ring', { scale: 0.35, opacity: 0, transformOrigin: 'center center' });
      gsap.set('.sm-ring-2', { scale: 0.25, opacity: 0, transformOrigin: 'center center' });
      gsap.set('.sm-paper', { scale: 0.2, rotation: -20, opacity: 0, transformOrigin: 'center center' });
      gsap.set('.sm-scanbar', { y: -62, opacity: 0 });
      gsap.set('.sm-paper-line', { scaleX: 0, transformOrigin: 'left center' });
      gsap.set('.sm-logo-pill', { scaleX: 0.28, opacity: 0, transformOrigin: 'center center' });
      gsap.set('.sm-shimmer', { x: -340, opacity: 0 });
      gsap.set('.sm-wordmark', { y: 14, opacity: 0 });
      gsap.set('.sm-penguin-badge', { scale: 0, rotation: -24, opacity: 0, transformOrigin: 'center center' });
      gsap.set('.sm-badge-eye', { scaleY: 1, transformOrigin: 'center center' });
      gsap.set('.sm-sparkle', { scale: 0, rotation: -35, opacity: 0, transformOrigin: 'center center' });
      gsap.set('.sm-tagline', { y: 12, opacity: 0 });

      // STAGE 1: Crystalline 2D Snowflake spins in with double frost ripple + orbiting ice crystals
      tl.to('.sm-flake-hero', {
        scale: 1.12,
        rotation: 0,
        opacity: 1,
        duration: 0.5,
        ease: 'back.out(1.8)',
        onStart: () => {
          if (!muted) sfxSnowflakeChime();
        },
      })
        .to('.sm-orbit', { opacity: 1, rotation: 110, duration: 0.78, ease: 'power2.out' }, 0.12)
        .to('.sm-ring', { scale: 1.55, opacity: 0.65, duration: 0.4, ease: 'power2.out' }, 0.16)
        .to('.sm-ring', { scale: 2.2, opacity: 0, duration: 0.35, ease: 'power2.out' }, 0.54)
        .to('.sm-ring-2', { scale: 1.35, opacity: 0.45, duration: 0.36, ease: 'power2.out' }, 0.28)
        .to('.sm-ring-2', { scale: 1.9, opacity: 0, duration: 0.32, ease: 'power2.out' }, 0.62)
        // STAGE 2: Snowflake morphs smoothly into a crisp printed 2D Paper Sheet + cyan laser scanline!
        .to('.sm-flake-hero', { scale: 0.15, rotation: 110, opacity: 0, duration: 0.28, ease: 'power2.in' }, 0.72)
        .to('.sm-orbit', { opacity: 0, duration: 0.2 }, 0.72)
        .to(
          '.sm-paper',
          {
            scale: 1,
            rotation: 0,
            opacity: 1,
            duration: 0.38,
            ease: 'back.out(2)',
            onStart: () => {
              if (!muted) sfxPaperFlick();
            },
          },
          0.84
        )
        .to('.sm-scanbar', { opacity: 0.95, duration: 0.08 }, 0.98)
        .to('.sm-scanbar', { y: 54, duration: 0.44, ease: 'power1.inOut' }, 1.02)
        .to('.sm-scanbar', { opacity: 0, duration: 0.12 }, 1.42)
        .to('.sm-paper-line', { scaleX: 1, stagger: 0.06, duration: 0.22, ease: 'power2.out' }, 1.04)
        // STAGE 3: Paper expands into glossy Printango Motion Logo Pill + shimmer sweep + cute blinking penguin emblem!
        .to('.sm-paper', { scaleX: 2.1, scaleY: 0.52, opacity: 0, duration: 0.26, ease: 'power2.in' }, 1.54)
        .to(
          '.sm-logo-pill',
          {
            scaleX: 1,
            opacity: 1,
            duration: 0.46,
            ease: 'elastic.out(1, 0.65)',
            onStart: () => {
              if (!muted) sfxLogoPop();
            },
          },
          1.66
        )
        .to('.sm-wordmark', { y: 0, opacity: 1, duration: 0.38, ease: 'power3.out' }, 1.8)
        .to(
          '.sm-penguin-badge',
          {
            scale: 1,
            rotation: 0,
            opacity: 1,
            duration: 0.42,
            ease: 'back.out(2.4)',
          },
          1.84
        )
        // Cute blink inside the penguin emblem + glossy shimmer sweep across the pill!
        .to('.sm-badge-eye', { scaleY: 0.12, duration: 0.07, repeat: 1, yoyo: true }, 2.28)
        .to('.sm-shimmer', { opacity: 0.65, duration: 0.1 }, 2.02)
        .to('.sm-shimmer', { x: 340, duration: 0.65, ease: 'power2.inOut' }, 2.04)
        .to('.sm-shimmer', { opacity: 0, duration: 0.15 }, 2.58)
        .to(
          '.sm-sparkle',
          {
            scale: 1,
            rotation: 0,
            opacity: 1,
            stagger: 0.06,
            duration: 0.28,
            ease: 'back.out(2.4)',
          },
          1.98
        )
        .to('.sm-sparkle', { rotation: 25, duration: 0.9, ease: 'sine.inOut' }, 2.26)
        .to('.sm-tagline', { y: 0, opacity: 1, duration: 0.36, ease: 'power2.out' }, 2.08)
        // Extra matching sound cues synced to each visual beat
        .call(() => { if (!muted) sfxFrostRipple(); }, undefined, 0.16)
        .call(() => { if (!muted) sfxMorphSwish(); }, undefined, 0.72)
        .call(() => { if (!muted) sfxScanline(); }, undefined, 0.98)
        .call(() => { if (!muted) sfxPrintTicks(); }, undefined, 1.04)
        .call(() => { if (!muted) sfxStretch(); }, undefined, 1.54)
        .call(() => { if (!muted) sfxPenguinBoop(); }, undefined, 1.84)
        .call(() => { if (!muted) sfxSparkles(); }, undefined, 1.98)
        .call(() => { if (!muted) sfxShimmer(); }, undefined, 2.04)
        .call(() => { if (!muted) sfxBlink(); }, undefined, 2.28)
        .call(() => { if (!muted) sfxPeelWhoosh(); }, undefined, 3.46)
        // STAGE 4: Clean peel upward
        .to(
          el,
          {
            clipPath: 'inset(0% 0% 100% 0%)',
            duration: 0.62,
            ease: 'power3.inOut',
          },
          3.48
        );
    }, el);

    const safety = window.setTimeout(finish, 12000);
    return () => {
      window.clearTimeout(safety);
      ctx.revert();
    };
  }, [finish, muted]);

  return (
    <div
      ref={stageRef}
      className={`ip-stage${embedded ? ' ip-stage--embedded' : ''}`}
      data-intro="preview-snowflake-morph"
    >
      <div className="ip-snow-layer" aria-hidden="true">
        {SNOW_DOTS.map((d, idx) => (
          <span
            key={idx}
            className="ip-snow-dot"
            style={{
              left: d.left,
              width: d.size,
              height: d.size,
              animationDuration: `${d.dur}s`,
              animationDelay: `${d.delay}s`,
            }}
          />
        ))}
      </div>

      <svg className="ip-svg" viewBox="0 0 820 400" role="img" aria-label="2D Snowflake to Paper to Logo Morph">
        <defs>
          <clipPath id="sm-pill-clip">
            <rect x="126" y="130" width="568" height="132" rx="28" />
          </clipPath>
          <linearGradient id="sm-shimmer-grad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0" />
            <stop offset="50%" stopColor="#bae6fd" stopOpacity="0.85" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Concentric Expanding Frost Pulse Rings */}
        <circle className="sm-ring ip-hidden" cx="410" cy="196" r="56" fill="none" stroke="#38bdf8" strokeWidth="3.2" />
        <circle className="sm-ring-2 ip-hidden" cx="410" cy="196" r="46" fill="none" stroke="#d4161b" strokeWidth="2" strokeDasharray="6 6" />

        {/* Orbiting Mini Ice Crystals during Snowflake Stage */}
        <g className="sm-orbit ip-hidden">
          <circle cx="410" cy="108" r="5" fill="#38bdf8" />
          <circle cx="496" cy="196" r="4" fill="#d4161b" />
          <circle cx="410" cy="284" r="5" fill="#38bdf8" />
          <circle cx="324" cy="196" r="4" fill="#122336" />
        </g>

        {/* Stage 1: Hero 6-Pointed 2D Snowflake */}
        <g className="sm-flake-hero ip-hidden" transform="translate(410, 196)">
          <g stroke="#122336" strokeWidth="4.6" strokeLinecap="round">
            <line x1="0" y1="-64" x2="0" y2="64" />
            <line x1="-55" y1="-32" x2="55" y2="32" />
            <line x1="55" y1="-32" x2="-55" y2="32" />
          </g>
          <g stroke="#38bdf8" strokeWidth="3.2" strokeLinecap="round">
            <path d="M -12 -46 L 0 -34 L 12 -46 M -12 46 L 0 34 L 12 46" fill="none" />
            <path d="M -46 -12 L -30 -18 L -34 -34 M 46 12 L 30 18 L 34 34" fill="none" />
            <path d="M 46 -12 L 30 -18 L 34 -34 M -46 12 L -30 18 L -34 34" fill="none" />
          </g>
          <circle cx="0" cy="0" r="14" fill="#ffffff" stroke="#d4161b" strokeWidth="4" />
        </g>

        {/* Stage 2: Crisp 2D Printed Paper Sheet + Laser Scanline */}
        <g className="sm-paper ip-hidden" transform="translate(410, 196)">
          <rect x="-56" y="-70" width="112" height="140" rx="10" fill="#ffffff" stroke="#122336" strokeWidth="3.6" />
          <path d="M 28 -70 L 56 -42 L 28 -42 Z" fill="#dbeafe" stroke="#122336" strokeWidth="3" strokeLinejoin="round" />
          <line className="sm-paper-line" x1="-36" y1="-26" x2="18" y2="-26" stroke="#d4161b" strokeWidth="5" strokeLinecap="round" />
          <line className="sm-paper-line" x1="-36" y1="-4" x2="34" y2="-4" stroke="#8fa6bd" strokeWidth="3.6" strokeLinecap="round" />
          <line className="sm-paper-line" x1="-36" y1="16" x2="28" y2="16" stroke="#8fa6bd" strokeWidth="3.6" strokeLinecap="round" />
          <line className="sm-paper-line" x1="-36" y1="36" x2="14" y2="36" stroke="#8fa6bd" strokeWidth="3.6" strokeLinecap="round" />
          {/* Glowing Print Scanline */}
          <rect className="sm-scanbar ip-hidden" x="-52" y="0" width="104" height="5" rx="2.5" fill="#38bdf8" />
        </g>

        {/* Stage 3: Sleek Printango Motion Logo Lockup */}
        <g className="sm-logo-pill ip-hidden" transform="translate(410, 196)">
          <rect x="-284" y="-66" width="568" height="132" rx="28" fill="#ffffff" stroke="#122336" strokeWidth="3.5" />
          <rect x="-274" y="-56" width="548" height="112" rx="21" fill="none" stroke="#dbeafe" strokeWidth="2.5" />
        </g>

        {/* Glossy Shimmer Sweep clipped cleanly to pill */}
        <g clipPath="url(#sm-pill-clip)">
          <rect
            className="sm-shimmer ip-hidden"
            x="330"
            y="120"
            width="140"
            height="160"
            transform="skewX(-18)"
            fill="url(#sm-shimmer-grad)"
          />
        </g>

        {/* Cute Circular 2D Penguin Emblem inside Lockup */}
        <g className="sm-penguin-badge ip-hidden" transform="translate(204, 196)">
          <circle cx="0" cy="0" r="41" fill="#e0f2fe" stroke="#122336" strokeWidth="3.2" />
          <path d="M -22 24 C -24 -6, -15 -22, 0 -22 C 15 -22, 24 -6, 22 24 Z" fill="#1e344c" stroke="#122336" strokeWidth="2.6" />
          <ellipse cx="0" cy="8" rx="14" ry="15" fill="#ffffff" />
          <path d="M -18 4 Q 0 12 18 4 L 16 11 Q 0 18 -16 11 Z" fill="#d4161b" stroke="#122336" strokeWidth="2" />
          <g className="sm-badge-eye">
            <circle cx="-7" cy="-8" r="2.9" fill="#122336" />
            <circle cx="7" cy="-8" r="2.9" fill="#122336" />
            <circle cx="-8" cy="-9" r="0.9" fill="#ffffff" />
            <circle cx="6" cy="-9" r="0.9" fill="#ffffff" />
          </g>
          <ellipse cx="-13" cy="-2" rx="3.4" ry="1.8" fill="#fca5a5" opacity="0.8" />
          <ellipse cx="13" cy="-2" rx="3.4" ry="1.8" fill="#fca5a5" opacity="0.8" />
          <path d="M -5 -3 Q 0 -6 5 -3 Q 0 3 -5 -3 Z" fill="#f59e0b" stroke="#122336" strokeWidth="1.8" />
          <path d="M -17 -16 C -15 -32, 15 -32, 17 -16 Z" fill="#38bdf8" stroke="#122336" strokeWidth="2.4" />
          <circle cx="0" cy="-31" r="4.6" fill="#ffffff" stroke="#122336" strokeWidth="2" />
        </g>

        {/* Bold Printango Wordmark centered cleanly inside Lockup */}
        <g className="sm-wordmark ip-hidden">
          <text className="ip-wordmark-serif" x="268" y="222" fontSize="82" fill="#122336">
            <tspan fill="#d4161b">P</tspan>rintango
          </text>
        </g>

        {/* Corner Twinkling Sparkles */}
        <g className="sm-sparkle ip-hidden" transform="translate(106, 118)">
          <path d="M 0 -11 L 0 11 M -11 0 L 11 0 M -7 -7 L 7 7 M 7 -7 L -7 7" stroke="#38bdf8" strokeWidth="2.5" strokeLinecap="round" />
        </g>
        <g className="sm-sparkle ip-hidden" transform="translate(716, 120)">
          <path d="M 0 -11 L 0 11 M -11 0 L 11 0 M -7 -7 L 7 7 M 7 -7 L -7 7" stroke="#d4161b" strokeWidth="2.5" strokeLinecap="round" />
        </g>
        <g className="sm-sparkle ip-hidden" transform="translate(698, 278)">
          <path d="M 0 -8 L 2 -2 L 8 0 L 2 2 L 0 8 L -2 2 L -8 0 L -2 -2 Z" fill="#38bdf8" />
        </g>

        <text className="sm-tagline ip-tagline-mono ip-hidden" x="410" y="328" textAnchor="middle">
          PRINTANGO SMVITM · BANTAKAL
        </text>
      </svg>
    </div>
  );
};

export default SnowflakeMorphIntro;
