import React, { useCallback, useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { FastForward, Volume2, VolumeX } from 'lucide-react';
import { audioEngine } from './audioEngine';
import { isIntroSfxRunning, stopIntroSfx, unlockIntroSfx } from './introSfx';
import SnowflakeMorphIntro from './previews/SnowflakeMorphIntro';
import './previews/IntroPreviews.css';

interface SiteIntroProps {
  onComplete?: () => void;
}

/**
 * Live site intro:
 * 1. Shows a sleek ~1.4s Printango loading animation (origami P-penguin + segmented progress bar 0% -> 100%).
 * 2. Automatically launches straight into the Snowflake -> Paper -> Logo Morph intro with no click required.
 */
export const SiteIntro: React.FC<SiteIntroProps> = ({ onComplete }) => {
  const doneRef = useRef(false);
  const [entered, setEntered] = useState<boolean>(false);
  const [loadPct, setLoadPct] = useState<number>(0);
  const [muted, setMuted] = useState<boolean>(() => audioEngine.isMuted());
  const [runKey, setRunKey] = useState<number>(0);

  const finish = useCallback(() => {
    if (doneRef.current) return;
    doneRef.current = true;
    audioEngine.stopAll();
    stopIntroSfx();
    onComplete?.();
  }, [onComplete]);

  // Lock page scroll while loader or intro overlay is active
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

  // Smooth ~1.4s loading animation -> direct auto-entry into SnowflakeMorphIntro
  useEffect(() => {
    if (entered) return;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const obj = { pct: 0 };

    const tween = gsap.to(obj, {
      pct: 100,
      duration: reduced ? 0.25 : 1.35,
      ease: 'power2.inOut',
      onUpdate: () => setLoadPct(Math.round(obj.pct)),
      onComplete: () => {
        void audioEngine.unlock().catch(() => {});
        void unlockIntroSfx().catch(() => {});
        window.setTimeout(() => {
          setEntered(true);
          setRunKey((k) => k + 1);
        }, 140);
      },
    });

    return () => {
      tween.kill();
    };
  }, [entered]);

  // Auto-finish quickly for reduced-motion users
  useEffect(() => {
    if (!entered) return;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (!reduced) return;
    const timer = window.setTimeout(finish, 600);
    return () => window.clearTimeout(timer);
  }, [entered, finish]);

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
    const litBars = Math.round((loadPct / 100) * 18);
    return (
      <div
        className="ip-gate"
        data-intro="printango-loader"
        style={{
          background:
            'radial-gradient(ellipse at 50% 42%, #faf8f3 0%, #f1efe9 65%, #e7e4dc 100%)',
        }}
      >
        <div
          className="ip-gate-content"
          style={{ gap: '20px', maxWidth: '300px', width: '82vw' }}
        >
          <div className="ip-gate-orbit-wrap" style={{ width: '150px', height: '150px' }}>
            <svg
              className="ip-gate-ring-outer"
              viewBox="0 0 220 220"
              fill="none"
              aria-hidden="true"
              style={{ color: 'rgba(18, 38, 60, 0.22)' }}
            >
              <circle
                cx="110"
                cy="110"
                r="98"
                stroke="currentColor"
                strokeWidth="1.4"
                strokeDasharray="6 9"
              />
              <circle cx="110" cy="12" r="4.5" fill="#2cb7f0" />
              <circle cx="208" cy="110" r="3.8" fill="#d9161b" />
            </svg>

            <div className="ip-gate-logo-float" style={{ width: '82px', height: '82px' }}>
              <img
                src="/assets/printango-p-logo.png"
                alt="Printango logo"
                className="ip-gate-logo-img"
                draggable={false}
              />
            </div>
          </div>

          <div style={{ width: '100%' }}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'baseline',
                marginBottom: '8px',
                fontFamily: "'Inter', system-ui, sans-serif",
                fontSize: '12px',
                fontWeight: 700,
                letterSpacing: '0.1em',
                textTransform: 'uppercase',
                color: '#12263c',
              }}
            >
              <span>
                <b style={{ color: '#d9161b' }}>P</b>RINTANGO
              </span>
              <span style={{ color: '#0284c7', fontVariantNumeric: 'tabular-nums' }}>
                {loadPct}%
              </span>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(18, 1fr)',
                gap: '3px',
                height: '10px',
              }}
              role="progressbar"
              aria-valuenow={loadPct}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              {Array.from({ length: 18 }).map((_, idx) => (
                <i
                  key={idx}
                  style={{
                    display: 'block',
                    borderRadius: '2px',
                    transform: 'skewX(-18deg)',
                    background:
                      idx < litBars
                        ? idx > 13
                          ? '#d9161b'
                          : '#2cb7f0'
                        : 'rgba(18, 38, 60, 0.12)',
                    transition: 'background-color 0.12s ease',
                  }}
                />
              ))}
            </div>
          </div>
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
