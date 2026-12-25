import React, { useCallback, useEffect, useRef } from 'react';
import gsap from 'gsap';
import { audioEngine } from '../audioEngine';
import './IntroPreviews.css';

export interface IntroPreviewProps {
  onComplete?: () => void;
  embedded?: boolean;
  muted?: boolean;
}

const SNOW_DOTS = [
  { left: '8%', size: 6, dur: 6.5, delay: 0 },
  { left: '21%', size: 8, dur: 8.2, delay: 1.1 },
  { left: '36%', size: 5, dur: 7.0, delay: 0.4 },
  { left: '52%', size: 7, dur: 7.8, delay: 1.8 },
  { left: '68%', size: 6, dur: 6.8, delay: 0.9 },
  { left: '83%', size: 8, dur: 8.5, delay: 0.3 },
  { left: '93%', size: 5, dur: 7.4, delay: 1.5 },
];

export const BellySlideIntro: React.FC<IntroPreviewProps> = ({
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

      gsap.set('.bs-snow-ground', { scaleX: 0.7, opacity: 0, transformOrigin: 'center center' });
      gsap.set('.bs-paper', { x: 460, y: -120, rotation: 24, opacity: 0, transformOrigin: 'center center' });
      gsap.set('.bs-penguin', { x: -240, y: 235, rotation: 16, scaleX: 1.12, scaleY: 0.88, opacity: 0, transformOrigin: '0px 0px' });
      gsap.set('.bs-spray', { scale: 0, opacity: 0, transformOrigin: 'center center' });
      gsap.set('.bs-wordmark', { y: 24, opacity: 0 });
      gsap.set('.bs-tagline', { y: 12, opacity: 0 });
      gsap.set('.bs-scarf-tail', { rotation: -12, transformOrigin: '0px 0px' });

      // 1. Snow slope appears + floating printed page drifts in
      tl.to('.bs-snow-ground', { scaleX: 1, opacity: 1, duration: 0.36, ease: 'power2.out' })
        .to(
          '.bs-paper',
          {
            opacity: 1,
            x: 340,
            y: 120,
            rotation: -10,
            duration: 0.72,
            ease: 'sine.inOut',
            onStart: () => {
              if (!muted) audioEngine.play('paper-insert', { volume: 0.32 });
            },
          },
          0.1
        )
        // 2. Cute 2D penguin belly-slides in from left with snow spray!
        .to(
          '.bs-penguin',
          {
            opacity: 1,
            x: 155,
            y: 238,
            rotation: 12,
            duration: 0.62,
            ease: 'power2.out',
            onStart: () => {
              if (!muted) audioEngine.play('penguin-footstep', { volume: 0.35 });
            },
          },
          0.35
        )
        .to('.bs-scarf-tail', { rotation: 18, duration: 0.2, repeat: 3, yoyo: true, ease: 'sine.inOut' }, 0.38)
        .to(
          '.bs-spray',
          {
            scale: 1,
            opacity: 0.9,
            stagger: 0.05,
            duration: 0.25,
            ease: 'back.out(2)',
          },
          0.45
        )
        .to('.bs-spray', { y: -18, opacity: 0, duration: 0.32, ease: 'power1.out' }, 0.78)
        // 3. Penguin pops upright & catches the drifting sheet!
        .to(
          '.bs-penguin',
          {
            x: 240,
            y: 200,
            rotation: 0,
            scaleX: 0.94,
            scaleY: 1.08,
            duration: 0.34,
            ease: 'back.out(2.2)',
          },
          0.95
        )
        .to(
          '.bs-penguin',
          {
            scaleX: 1,
            scaleY: 1,
            duration: 0.22,
            ease: 'power2.out',
          },
          1.28
        )
        .to(
          '.bs-paper',
          {
            x: 292,
            y: 174,
            rotation: 8,
            scale: 0.86,
            duration: 0.36,
            ease: 'back.out(1.8)',
            onComplete: () => {
              if (!muted) audioEngine.play('logo-reveal-impact', { volume: 0.4 });
            },
          },
          0.98
        )
        // 4. Printango wordmark slides in right next to penguin
        .to(
          '.bs-wordmark',
          {
            y: 0,
            opacity: 1,
            duration: 0.52,
            ease: 'power3.out',
          },
          1.35
        )
        .to(
          '.bs-tagline',
          {
            y: 0,
            opacity: 1,
            duration: 0.42,
            ease: 'power2.out',
          },
          1.62
        )
        // 5. Hold & peel upward
        .to(
          el,
          {
            clipPath: 'inset(0% 0% 100% 0%)',
            duration: 0.65,
            ease: 'power3.inOut',
          },
          3.15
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
      data-intro="preview-belly-slide"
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

      <svg className="ip-svg" viewBox="0 0 820 400" role="img" aria-label="Printango Belly Slide Intro">
        {/* Snow drift floor */}
        <ellipse className="bs-snow-ground ip-hidden" cx="410" cy="296" rx="310" ry="26" fill="#ffffff" stroke="#b9d4ea" strokeWidth="2.5" />

        {/* Snow spray puffs */}
        <g className="bs-spray ip-hidden">
          <circle cx="105" cy="264" r="9" fill="#ffffff" stroke="#8ec2e8" strokeWidth="2" />
          <circle cx="88" cy="252" r="6" fill="#e6f4ff" stroke="#8ec2e8" strokeWidth="2" />
          <circle cx="122" cy="272" r="5" fill="#ffffff" stroke="#8ec2e8" strokeWidth="2" />
        </g>

        {/* Drifting printed paper sheet */}
        <g className="bs-paper ip-hidden">
          <rect x="-28" y="-34" width="56" height="68" rx="6" fill="#ffffff" stroke="#122336" strokeWidth="3.2" />
          <line x1="-16" y1="-16" x2="14" y2="-16" stroke="#d4161b" strokeWidth="3.5" strokeLinecap="round" />
          <line x1="-16" y1="-4" x2="16" y2="-4" stroke="#8fa6bd" strokeWidth="2.6" strokeLinecap="round" />
          <line x1="-16" y1="8" x2="10" y2="8" stroke="#8fa6bd" strokeWidth="2.6" strokeLinecap="round" />
          <line x1="-16" y1="20" x2="14" y2="20" stroke="#8fa6bd" strokeWidth="2.6" strokeLinecap="round" />
        </g>

        {/* Cute 2D Ink-Outlined Printango Penguin */}
        <g className="bs-penguin ip-hidden">
          {/* Feet */}
          <ellipse cx="-16" cy="54" rx="13" ry="6.5" fill="#f59e0b" stroke="#122336" strokeWidth="3" />
          <ellipse cx="16" cy="54" rx="13" ry="6.5" fill="#f59e0b" stroke="#122336" strokeWidth="3" />
          {/* Body */}
          <path
            d="M -38 22 C -42 -24, -26 -54, 0 -54 C 26 -54, 42 -24, 38 22 C 36 46, 20 54, 0 54 C -20 54, -36 46, -38 22 Z"
            fill="#1e344c"
            stroke="#122336"
            strokeWidth="3.6"
          />
          {/* Belly */}
          <ellipse cx="0" cy="14" rx="25" ry="33" fill="#ffffff" stroke="#122336" strokeWidth="2.4" />
          {/* Left Flipper */}
          <path d="M -36 -4 C -54 8, -50 28, -32 24" fill="#1e344c" stroke="#122336" strokeWidth="3.2" strokeLinecap="round" />
          {/* Right Flipper reaching up */}
          <path d="M 35 -4 C 54 -14, 56 8, 36 18" fill="#1e344c" stroke="#122336" strokeWidth="3.2" strokeLinecap="round" />
          {/* Crimson Scarf */}
          <path d="M -29 -10 Q 0 2 29 -10 L 27 2 Q 0 13 -27 2 Z" fill="#d4161b" stroke="#122336" strokeWidth="2.8" />
          <g className="bs-scarf-tail" transform="translate(-22, -2)">
            <path d="M 0 0 L -18 16 L -8 24 L 6 8 Z" fill="#d4161b" stroke="#122336" strokeWidth="2.6" strokeLinejoin="round" />
          </g>
          {/* Eyes & Rosy Cheeks */}
          <circle cx="-12" cy="-28" r="4.2" fill="#122336" />
          <circle cx="12" cy="-28" r="4.2" fill="#122336" />
          <circle cx="-13.5" cy="-29.5" r="1.4" fill="#ffffff" />
          <circle cx="10.5" cy="-29.5" r="1.4" fill="#ffffff" />
          <ellipse cx="-20" cy="-20" rx="5.5" ry="3" fill="#fca5a5" opacity="0.7" />
          <ellipse cx="20" cy="-20" rx="5.5" ry="3" fill="#fca5a5" opacity="0.7" />
          {/* Beak */}
          <path d="M -8 -22 Q 0 -26 8 -22 Q 0 -13 -8 -22 Z" fill="#f59e0b" stroke="#122336" strokeWidth="2.6" strokeLinejoin="round" />
          {/* Winter Beanie */}
          <path d="M -30 -44 C -28 -68, 28 -68, 30 -44 Z" fill="#38bdf8" stroke="#122336" strokeWidth="3.2" />
          <rect x="-33" y="-48" width="66" height="10" rx="5" fill="#e0f2fe" stroke="#122336" strokeWidth="2.8" />
          <circle cx="0" cy="-68" r="7.5" fill="#ffffff" stroke="#122336" strokeWidth="2.8" />
        </g>

        {/* Wordmark */}
        <g className="bs-wordmark ip-hidden" transform="translate(352, 232)">
          <text className="ip-wordmark-serif" fontSize="80" fill="#122336">
            <tspan fill="#d4161b">P</tspan>rintango
          </text>
        </g>

        {/* Tagline */}
        <text className="bs-tagline ip-tagline-mono ip-hidden" x="410" y="346" textAnchor="middle">
          SMVITM CAMPUS PRINT STUDIO · ZERO QUEUES
        </text>
      </svg>
    </div>
  );
};

export default BellySlideIntro;
