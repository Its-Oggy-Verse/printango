import React, { useCallback, useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ArrowRight, FastForward, Volume2, VolumeX } from 'lucide-react';
import { audioEngine } from './audioEngine';
import { isIntroSfxRunning, stopIntroSfx, unlockIntroSfx } from './introSfx';
import SnowflakeMorphIntro from './previews/SnowflakeMorphIntro';
import './previews/IntroPreviews.css';

interface SiteIntroProps {
  onComplete?: () => void;
}

/**
 * Live site intro:
 * 1. Shows the airy whitish Aurora Frost "Step Inside" gate featuring the
 *    free-floating origami P-penguin logo (no square box) + orbiting ice rings.
 * 2. One tap/click unlocks Web Audio synchronously inside the real user gesture
 *    so the Snowflake → Paper → Logo Morph intro plays with 100% synced sound
 *    on BOTH mobile & desktop — and hands off automatically to Jingle Bells.
 */
export const SiteIntro: React.FC<SiteIntroProps> = ({ onComplete }) => {
  const doneRef = useRef(false);
  const snowCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [entered, setEntered] = useState<boolean>(false);
  const [muted, setMuted] = useState<boolean>(() => audioEngine.isMuted());
  const [runKey, setRunKey] = useState<number>(0);

  const finish = useCallback(() => {
    if (doneRef.current) return;
    doneRef.current = true;
    audioEngine.stopAll();
    stopIntroSfx();
    onComplete?.();
  }, [onComplete]);

  // Lock page scroll while gate or intro overlay is active
  useEffect(() => {
    doneRef.current = false;
    gsap.ticker.lagSmoothing(0);
    void audioEngine.preload();

    const prevOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') finish();
    };
    window.addEventListener('keydown', onKey);

    return () => {
      window.removeEventListener('keydown', onKey);
      document.documentElement.style.overflow = prevOverflow;
      gsap.ticker.lagSmoothing(500, 33);
      audioEngine.stopAll();
    };
  }, [finish]);

  // Clearly visible icy snowfall (frost-blue bokeh + crisp white flakes + tiny 6-point crystals)
  useEffect(() => {
    if (entered) return;
    const canvas = snowCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const flakes = Array.from({ length: 58 }, (_, i) => ({
      x: Math.random(),
      y: Math.random(),
      r: 1.8 + Math.random() * 3.4,
      vy: 0.0014 + Math.random() * 0.0026,
      vx: (Math.random() - 0.5) * 0.0008,
      driftPhase: Math.random() * Math.PI * 2,
      driftAmp: 0.00035 + Math.random() * 0.00045,
      a: 0.52 + Math.random() * 0.42,
      rot: Math.random() * Math.PI * 2,
      rotSpeed: (Math.random() - 0.5) * 0.018,
      kind: i % 5 === 0 ? 'crystal' : i % 3 === 0 ? 'blue' : 'white',
    }));

    let raf = 0;
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    const drawCrystal = (x: number, y: number, r: number, rot: number, alpha: number) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.strokeStyle = `rgba(14, 165, 233, ${alpha * 0.72})`;
      ctx.lineWidth = 1.15;
      ctx.lineCap = 'round';
      for (let k = 0; k < 3; k++) {
        ctx.rotate(Math.PI / 3);
        ctx.beginPath();
        ctx.moveTo(0, -r * 1.45);
        ctx.lineTo(0, r * 1.45);
        ctx.stroke();
      }
      ctx.restore();
    };

    const draw = () => {
      const w = canvas.getBoundingClientRect().width;
      const h = canvas.getBoundingClientRect().height;
      ctx.clearRect(0, 0, w, h);

      for (const f of flakes) {
        f.driftPhase += 0.022;
        f.y += f.vy;
        f.x += f.vx + Math.sin(f.driftPhase) * f.driftAmp;
        f.rot += f.rotSpeed;
        if (f.y > 1.05) {
          f.y = -0.05;
          f.x = Math.random();
        }
        if (f.x > 1.05) f.x = -0.05;
        if (f.x < -0.05) f.x = 1.05;

        const px = f.x * w;
        const py = f.y * h;

        if (f.kind === 'crystal') {
          drawCrystal(px, py, f.r + 1.2, f.rot, f.a);
        } else {
          ctx.beginPath();
          ctx.arc(px, py, f.r, 0, Math.PI * 2);
          if (f.kind === 'blue') {
            ctx.fillStyle = `rgba(125, 211, 252, ${f.a * 0.72})`;
          } else {
            ctx.fillStyle = `rgba(255, 255, 255, ${f.a})`;
            ctx.strokeStyle = `rgba(56, 189, 248, ${f.a * 0.35})`;
            ctx.lineWidth = 0.8;
            ctx.stroke();
          }
          ctx.fill();
        }
      }
      raf = requestAnimationFrame(draw);
    };

    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, [entered]);

  // Once entered, auto-finish quickly for reduced-motion users
  useEffect(() => {
    if (!entered) return;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (!reduced) return;
    const timer = window.setTimeout(finish, 600);
    return () => window.clearTimeout(timer);
  }, [entered, finish]);

  const handleEnter = useCallback(() => {
    // Synchronously unlock Web Audio right inside the real user gesture!
    void audioEngine.unlock().catch(() => {});
    void unlockIntroSfx().then(() => {
      setEntered(true);
      setRunKey((k) => k + 1);
    });
  }, []);

  const handleSoundClick = useCallback(() => {
    setMuted((m) => {
      const next = !m;
      audioEngine.setMuted(next);
      if (next) {
        stopIntroSfx();
      } else {
        void unlockIntroSfx().then((ok) => {
          if (ok && !isIntroSfxRunning()) {
            // Audio context ready for remaining cues
          }
        });
      }
      return next;
    });
  }, []);

  if (!entered) {
    return (
      <div className="ip-gate" data-intro="printango-aurora-gate">
        <div className="ip-gate-aurora ip-gate-aurora--a" aria-hidden="true" />
        <div className="ip-gate-aurora ip-gate-aurora--b" aria-hidden="true" />
        <div className="ip-gate-aurora ip-gate-aurora--c" aria-hidden="true" />
        <canvas ref={snowCanvasRef} className="ip-gate-snow" aria-hidden="true" />

        <div className="ip-gate-content">
          <div className="ip-gate-orbit-wrap">
            <div className="ip-gate-halo" aria-hidden="true" />

            <svg className="ip-gate-ring-outer" viewBox="0 0 220 220" fill="none" aria-hidden="true">
              <circle cx="110" cy="110" r="98" stroke="currentColor" strokeWidth="1.2" strokeDasharray="6 9" />
              <circle cx="110" cy="12" r="4" fill="#38bdf8" />
              <circle cx="208" cy="110" r="3.4" fill="#d4161b" />
              <circle cx="110" cy="208" r="2.8" fill="#122336" opacity="0.7" />
            </svg>

            <svg className="ip-gate-ring-inner" viewBox="0 0 180 180" fill="none" aria-hidden="true">
              <path d="M90 10 A80 80 0 0 1 170 90" stroke="#ffffff" strokeWidth="2.4" strokeLinecap="round" opacity="0.95" />
              <path d="M90 170 A80 80 0 0 1 10 90" stroke="#38bdf8" strokeWidth="1.8" strokeLinecap="round" opacity="0.65" />
            </svg>

            <div className="ip-gate-logo-float">
              <img
                src="/assets/printango-p-logo.png"
                alt="Printango logo"
                className="ip-gate-logo-img"
                draggable={false}
              />
            </div>
          </div>

          <button
            type="button"
            className="ip-gate-btn"
            onClick={handleEnter}
            aria-label="Step inside Printango"
          >
            <span>Step Inside</span>
            <ArrowRight size={16} className="ip-gate-arrow" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div data-intro="printango-snowflake-morph">
      <SnowflakeMorphIntro key={runKey} onComplete={finish} muted={muted} />
      <div className="ip-controls ip-controls--site">
        <button
          type="button"
          className="ip-ctrl-btn"
          onClick={handleSoundClick}
          aria-label={muted ? 'Unmute intro audio' : 'Mute intro audio'}
        >
          {muted ? <VolumeX size={13} /> : <Volume2 size={13} />}
          {muted ? 'Muted' : 'Sound'}
        </button>
        <button
          type="button"
          className="ip-ctrl-btn ip-ctrl-btn--primary"
          onClick={finish}
          aria-label="Skip intro"
        >
          <FastForward size={13} />
          Skip
        </button>
      </div>
    </div>
  );
};

export default SiteIntro;
