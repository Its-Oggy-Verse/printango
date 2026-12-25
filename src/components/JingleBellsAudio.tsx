import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';

// Classic Jingle Bells chorus (freq Hz, duration in beats) — gentle winter music box arrangement
const E5 = 659.25;
const G5 = 783.99;
const C5 = 523.25;
const D5 = 587.33;
const F5 = 698.46;
const REST = 0;

const MELODY: Array<[number, number]> = [
  // Jin-gle bells, jin-gle bells
  [E5, 1], [E5, 1], [E5, 2],
  [E5, 1], [E5, 1], [E5, 2],
  // Jin-gle all the way
  [E5, 1], [G5, 1], [C5, 1.5], [D5, 0.5],
  [E5, 3.5], [REST, 0.5],
  // Oh what fun it is to ride
  [F5, 1], [F5, 1], [F5, 1.5], [F5, 0.5],
  [F5, 1], [E5, 1], [E5, 1], [E5, 0.5], [E5, 0.5],
  // In a one-horse o-pen sleigh
  [E5, 1], [D5, 1], [D5, 1], [E5, 1],
  [D5, 2], [G5, 2],

  // Phrase 2
  [E5, 1], [E5, 1], [E5, 2],
  [E5, 1], [E5, 1], [E5, 2],
  [E5, 1], [G5, 1], [C5, 1.5], [D5, 0.5],
  [E5, 3.5], [REST, 0.5],
  [F5, 1], [F5, 1], [F5, 1.5], [F5, 0.5],
  [F5, 1], [E5, 1], [E5, 1], [E5, 0.5], [E5, 0.5],
  // In a one-horse o-pen sleigh!
  [G5, 1], [G5, 1], [F5, 1], [D5, 1],
  [C5, 3.5], [REST, 2.5],
];

const TEMPO_BPM = 132;
const BEAT_SEC = 60 / TEMPO_BPM;
const SUBTLE_VOLUME = 0.17; // Warm, clearly audible cozy volume — never blasts speakers!

/**
 * Interactive Jingle Bells Audio + Cute Clickable Bell Pair:
 * - Background music-box "Jingle Bells" loop starts ON by default.
 * - Uses persistent mobile-safe unlock listeners (`touchstart`, `touchend`,
 *   `pointerdown`, `click`, `keydown`) that stay active until AudioContext is
 *   truly `running` — fixes the mobile bug where you had to toggle Off→On!
 * - Clicking the cute golden/crimson bell pair physically swings it and plays
 *   a crisp, resonant metallic "TUNN!" bell chime!
 */
export interface JingleBellsAudioProps {
  introActive?: boolean;
}

export const JingleBellsAudio: React.FC<JingleBellsAudioProps> = ({ introActive = false }) => {
  const [playing, setPlaying] = useState(true);
  const [ringing, setRinging] = useState(false);

  const ctxRef = useRef<AudioContext | null>(null);
  const masterRef = useRef<GainNode | null>(null);
  const noiseBufRef = useRef<AudioBuffer | null>(null);
  const timerRef = useRef<number | null>(null);
  const ringTimerRef = useRef<number | null>(null);
  const stepRef = useRef(0);
  const loopActiveRef = useRef(false);
  const playingRef = useRef(true);
  const introActiveRef = useRef(introActive);
  playingRef.current = playing;
  introActiveRef.current = introActive;

  const ensureAudio = useCallback((): AudioContext | null => {
    if (typeof window === 'undefined') return null;
    if (!ctxRef.current) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      const c = new AC();
      const master = c.createGain();
      master.gain.value = 0.0001;

      const lp = c.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 2800;
      lp.Q.value = 0.7;

      master.connect(lp);
      lp.connect(c.destination);

      const len = Math.floor(c.sampleRate * 0.2);
      const buf = c.createBuffer(1, len, c.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

      ctxRef.current = c;
      masterRef.current = master;
      noiseBufRef.current = buf;
    }
    return ctxRef.current;
  }, []);

  const playBellNote = useCallback((freq: number, durSec: number) => {
    const c = ctxRef.current;
    const master = masterRef.current;
    if (!c || !master || c.state !== 'running') return;

    const now = c.currentTime + 0.01;

    if (freq > 0) {
      const o1 = c.createOscillator();
      const g1 = c.createGain();
      o1.type = 'sine';
      o1.frequency.setValueAtTime(freq, now);
      g1.gain.setValueAtTime(0.0001, now);
      g1.gain.exponentialRampToValueAtTime(0.85, now + 0.012);
      g1.gain.exponentialRampToValueAtTime(0.0001, now + Math.max(0.45, durSec * 1.45));
      o1.connect(g1);
      g1.connect(master);
      o1.start(now);
      o1.stop(now + Math.max(0.5, durSec * 1.5));

      const o2 = c.createOscillator();
      const g2 = c.createGain();
      o2.type = 'triangle';
      o2.frequency.setValueAtTime(freq * 2, now);
      g2.gain.setValueAtTime(0.0001, now);
      g2.gain.exponentialRampToValueAtTime(0.14, now + 0.008);
      g2.gain.exponentialRampToValueAtTime(0.0001, now + Math.min(0.32, durSec * 0.7));
      o2.connect(g2);
      g2.connect(master);
      o2.start(now);
      o2.stop(now + Math.min(0.38, durSec * 0.75));
    }

    if (noiseBufRef.current) {
      const src = c.createBufferSource();
      src.buffer = noiseBufRef.current;
      const bp = c.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 6200;
      bp.Q.value = 4.5;
      const ng = c.createGain();
      ng.gain.setValueAtTime(0.0001, now);
      ng.gain.exponentialRampToValueAtTime(0.08, now + 0.006);
      ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
      src.connect(bp);
      bp.connect(ng);
      ng.connect(master);
      src.start(now);
      src.stop(now + 0.11);
    }
  }, []);

  /** Plays a crisp, tactile metallic "TUNN!" bell chime directly to destination */
  const playTunnChime = useCallback(() => {
    const c = ensureAudio();
    if (!c) return;

    const trigger = () => {
      if (c.state !== 'running') return;
      const now = c.currentTime + 0.005;

      // Rich bell partials (classic brass/sleigh "TUNN!" resonance)
      const partials: Array<{ freq: number; gain: number; dur: number }> = [
        { freq: 880, gain: 0.24, dur: 1.55 },     // Fundamental A5
        { freq: 1760, gain: 0.11, dur: 1.05 },    // Octave sheen
        { freq: 2637, gain: 0.06, dur: 0.72 },    // Bright brass ring
        { freq: 3520, gain: 0.035, dur: 0.45 },   // Shimmer tail
      ];

      partials.forEach((p) => {
        const osc = c.createOscillator();
        const g = c.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(p.freq, now);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.exponentialRampToValueAtTime(p.gain, now + 0.006);
        g.gain.exponentialRampToValueAtTime(0.0001, now + p.dur);
        osc.connect(g);
        g.connect(c.destination);
        osc.start(now);
        osc.stop(now + p.dur + 0.04);
      });

      // Tiny metallic clapper strike
      if (noiseBufRef.current) {
        const src = c.createBufferSource();
        src.buffer = noiseBufRef.current;
        const hp = c.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.value = 4200;
        const ng = c.createGain();
        ng.gain.setValueAtTime(0.0001, now);
        ng.gain.exponentialRampToValueAtTime(0.11, now + 0.003);
        ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.065);
        src.connect(hp);
        hp.connect(ng);
        ng.connect(c.destination);
        src.start(now);
        src.stop(now + 0.08);
      }
    };

    if (c.state === 'running') {
      trigger();
    } else {
      void c.resume().then(trigger).catch(() => {});
    }

    // Trigger playful physical swing animation on the bell SVG
    setRinging(false);
    if (ringTimerRef.current !== null) window.clearTimeout(ringTimerRef.current);
    requestAnimationFrame(() => {
      setRinging(true);
      ringTimerRef.current = window.setTimeout(() => setRinging(false), 950);
    });
  }, [ensureAudio]);

  const stopLoop = useCallback(() => {
    loopActiveRef.current = false;
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    const c = ctxRef.current;
    const master = masterRef.current;
    if (c && master && c.state === 'running') {
      const now = c.currentTime;
      master.gain.cancelScheduledValues(now);
      master.gain.setValueAtTime(Math.max(0.0001, master.gain.value), now);
      master.gain.exponentialRampToValueAtTime(0.0001, now + 0.25);
    }
  }, []);

  const beginSchedule = useCallback(() => {
    const c = ctxRef.current;
    const master = masterRef.current;
    if (!c || !master || c.state !== 'running' || !playingRef.current || introActiveRef.current) return;
    if (loopActiveRef.current) return; // Never double-schedule overlapping loops!

    loopActiveRef.current = true;
    const now = c.currentTime;
    master.gain.cancelScheduledValues(now);
    master.gain.setValueAtTime(Math.max(0.0001, master.gain.value), now);
    master.gain.exponentialRampToValueAtTime(SUBTLE_VOLUME, now + 0.35);

    const scheduleNext = () => {
      if (!playingRef.current || !loopActiveRef.current || introActiveRef.current || document.hidden) {
        loopActiveRef.current = false;
        return;
      }
      const [freq, beats] = MELODY[stepRef.current];
      const durSec = beats * BEAT_SEC;
      playBellNote(freq, durSec);
      stepRef.current = (stepRef.current + 1) % MELODY.length;
      timerRef.current = window.setTimeout(scheduleNext, durSec * 1000);
    };

    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    scheduleNext();
  }, [playBellNote]);

  const startLoop = useCallback(() => {
    const c = ensureAudio();
    if (!c) return;
    if (c.state === 'running') {
      beginSchedule();
    } else {
      void c.resume().then(() => {
        if (c.state === 'running') beginSchedule();
      }).catch(() => {});
    }
  }, [ensureAudio, beginSchedule]);

  const toggleMute = useCallback(() => {
    setPlaying((prev) => {
      const next = !prev;
      playingRef.current = next;
      if (next) {
        startLoop();
      } else {
        stopLoop();
      }
      return next;
    });
  }, [startLoop, stopLoop]);

  useEffect(() => {
    // Try immediate autoplay on load
    startLoop();

    // Persistent mobile-safe gesture unlock (capture phase + synchronous silent buffer):
    // unlocks on the VERY first tap/click anywhere on the page without needing Off→On!
    const unlockEvents: Array<keyof WindowEventMap> = [
      'touchstart',
      'touchend',
      'pointerdown',
      'mousedown',
      'click',
      'keydown',
    ];

    const detachUnlock = () => {
      unlockEvents.forEach((ev) => window.removeEventListener(ev, tryUnlock, true));
    };

    const tryUnlock = () => {
      const c = ensureAudio();
      if (!c) return;

      // Synchronous 1-sample silent tick required by iOS Safari / mobile Chrome
      try {
        const b = c.createBuffer(1, 1, 22050);
        const s = c.createBufferSource();
        s.buffer = b;
        s.connect(c.destination);
        s.start(0);
      } catch {
        // Ignore if not allowed yet
      }

      if (c.state === 'running') {
        if (playingRef.current && !introActiveRef.current) beginSchedule();
        detachUnlock();
        return;
      }
      void c.resume().then(() => {
        if (c.state === 'running') {
          if (playingRef.current && !introActiveRef.current) beginSchedule();
          detachUnlock();
        }
      }).catch(() => {});
    };

    unlockEvents.forEach((ev) =>
      window.addEventListener(ev, tryUnlock, { passive: true, capture: true })
    );

    const onVisibility = () => {
      if (document.hidden) {
        stopLoop();
      } else if (playingRef.current && !introActiveRef.current) {
        startLoop();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      detachUnlock();
      document.removeEventListener('visibilitychange', onVisibility);
      if (ringTimerRef.current !== null) window.clearTimeout(ringTimerRef.current);
      stopLoop();
      if (ctxRef.current) {
        void ctxRef.current.close().catch(() => {});
        ctxRef.current = null;
      }
    };
  }, [ensureAudio, beginSchedule, startLoop, stopLoop]);

  // Pause Jingle Bells while the intro plays so intro SFX plays cleanly first;
  // resume automatically the moment the intro finishes!
  useEffect(() => {
    if (introActive) {
      stopLoop();
    } else if (playingRef.current) {
      startLoop();
    }
  }, [introActive, startLoop, stopLoop]);

  return (
    <div className="rp-jingle-wrap">
      {/* Realistic 3D-shaded spherical brass Jingle Bell — tap/click for a resonant "TUNN!" chime */}
      <button
        type="button"
        className={`rp-bell-ornament${ringing ? ' is-ringing' : ''}`}
        onClick={playTunnChime}
        aria-label="Ring the jingle bell"
        title="Tap to ring the jingle bell!"
      >
        <svg viewBox="0 0 64 74" width="32" height="37" aria-hidden="true" className="rp-bell-svg">
          <defs>
            {/* Polished spherical brass shading with bright upper-left studio highlight */}
            <radialGradient id="rpJingleSphere" cx="35%" cy="30%" r="72%" fx="32%" fy="26%">
              <stop offset="0%" stopColor="#fffde6" />
              <stop offset="12%" stopColor="#fce484" />
              <stop offset="32%" stopColor="#d9a62d" />
              <stop offset="56%" stopColor="#9d6d11" />
              <stop offset="80%" stopColor="#5a3906" />
              <stop offset="94%" stopColor="#8c6218" />
              <stop offset="100%" stopColor="#2e1b03" />
            </radialGradient>

            {/* Subtle cool snowy ambient bounce along bottom-right edge */}
            <radialGradient id="rpJingleBounce" cx="72%" cy="80%" r="48%">
              <stop offset="0%" stopColor="#cfe8ff" stopOpacity="0.34" />
              <stop offset="60%" stopColor="#9cc4eb" stopOpacity="0.1" />
              <stop offset="100%" stopColor="#9cc4eb" stopOpacity="0" />
            </radialGradient>

            {/* Raised cast-brass equator seam bead */}
            <linearGradient id="rpSeamGold" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#3b2404" />
              <stop offset="22%" stopColor="#c49123" />
              <stop offset="38%" stopColor="#fff6c7" />
              <stop offset="54%" stopColor="#dfb043" />
              <stop offset="78%" stopColor="#664408" />
              <stop offset="100%" stopColor="#2a1903" />
            </linearGradient>

            {/* Dark hollow interior behind the acoustic slit */}
            <radialGradient id="rpHollowDark" cx="50%" cy="45%" r="60%">
              <stop offset="0%" stopColor="#090501" />
              <stop offset="68%" stopColor="#1d1204" />
              <stop offset="100%" stopColor="#3d2708" />
            </radialGradient>

            {/* Inner steel/brass shaker pellet glimpsed inside the bell */}
            <radialGradient id="rpPelletMetal" cx="35%" cy="32%" r="65%">
              <stop offset="0%" stopColor="#f5e6a8" />
              <stop offset="45%" stopColor="#8f6c28" />
              <stop offset="100%" stopColor="#261704" />
            </radialGradient>

            {/* Top suspension loop metal */}
            <linearGradient id="rpLoopMetal" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#fff5bd" />
              <stop offset="45%" stopColor="#c79526" />
              <stop offset="100%" stopColor="#452c06" />
            </linearGradient>

            {/* Crimson braided hanging cord */}
            <linearGradient id="rpCord" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#5c1114" />
              <stop offset="50%" stopColor="#c01e25" />
              <stop offset="100%" stopColor="#42090c" />
            </linearGradient>

            {/* Clip path for the lower hemisphere acoustic cutout */}
            <clipPath id="rpSlitClip">
              <path d="M19.5 47.5 A4.4 4.4 0 1 1 25.5 52.8 Q32 56.2 38.5 52.8 A4.4 4.4 0 1 1 44.5 47.5 Q42.2 50.8 39.2 51.4 Q32 53.8 24.8 51.4 Q21.8 50.8 19.5 47.5 Z" />
            </clipPath>
          </defs>

          {/* Hanging crimson braided cord */}
          <rect x="30.6" y="0" width="2.8" height="11" rx="1.4" fill="url(#rpCord)" />

          {/* Cast brass top eyelet loop */}
          <ellipse cx="32" cy="12.5" rx="6.2" ry="5.2" fill="none" stroke="url(#rpLoopMetal)" strokeWidth="3.2" />

          {/* Turned neck collar where loop meets sphere */}
          <ellipse cx="32" cy="18.2" rx="7.2" ry="2.6" fill="url(#rpSeamGold)" />

          {/* Main spherical jingle bell body */}
          <circle cx="32" cy="41" r="24" fill="url(#rpJingleSphere)" />
          <circle cx="32" cy="41" r="24" fill="url(#rpJingleBounce)" />

          {/* Subtle curved studio-light reflection window (upper-left) */}
          <path
            d="M17.5 29 C19.5 24 24.5 20.8 30.2 20.3 C27.2 23.6 23.4 28.8 21.8 33.4 C19.6 32.6 18.1 30.8 17.5 29 Z"
            fill="#ffffff"
            opacity="0.52"
          />
          <ellipse cx="22.4" cy="26.5" rx="3.4" ry="1.8" transform="rotate(-34 22.4 26.5)" fill="#ffffff" opacity="0.72" />

          {/* Raised cast-brass equator seam bead (iconic jingle bell ridge) */}
          <path
            d="M8.1 38.8 C17 44.2 47 44.2 55.9 38.8 L56 41.3 C47 46.8 17 46.8 8 41.3 Z"
            fill="url(#rpSeamGold)"
          />
          {/* Crisp top highlight along the equator bead */}
          <path
            d="M9.4 39.2 C18 44.2 46 44.2 54.6 39.2"
            fill="none"
            stroke="#fff7cf"
            strokeWidth="0.9"
            opacity="0.6"
          />

          {/* Classic jingle bell lower acoustic slit & circular end holes (dark hollow interior) */}
          <path
            d="M19.5 47.5 A4.4 4.4 0 1 1 25.5 52.8 Q32 56.2 38.5 52.8 A4.4 4.4 0 1 1 44.5 47.5 Q42.2 50.8 39.2 51.4 Q32 53.8 24.8 51.4 Q21.8 50.8 19.5 47.5 Z"
            fill="url(#rpHollowDark)"
            stroke="#6e4b0d"
            strokeWidth="0.9"
          />

          {/* Gleaming inner metal shaker pellet visible inside the slit */}
          <g clipPath="url(#rpSlitClip)">
            <g className="rp-bell-clapper">
              <circle cx="32" cy="52.6" r="4.8" fill="url(#rpPelletMetal)" />
              <ellipse cx="30.6" cy="51.2" rx="1.4" ry="0.9" fill="#fff9d9" opacity="0.65" />
            </g>
          </g>

          {/* Razor-thin bright beveled inner edge along the bottom rim of the slit */}
          <path
            d="M18.2 53.6 Q32 57.6 45.8 53.6"
            fill="none"
            stroke="#fce484"
            strokeWidth="0.7"
            opacity="0.45"
          />
        </svg>
      </button>

      {/* Compact background music mute/unmute toggle */}
      <button
        type="button"
        className={`rp-btn o rp-btn--sm rp-jingle-btn${playing ? ' is-playing' : ''}`}
        onClick={toggleMute}
        aria-label={playing ? 'Mute Jingle Bells music' : 'Play subtle Jingle Bells music'}
        title={playing ? 'Mute Jingle Bells' : 'Play subtle Jingle Bells'}
      >
        {playing ? <Volume2 size={14} /> : <VolumeX size={14} />}
        <span className="rp-btn--hide-xs">{playing ? 'Bells On' : 'Bells'}</span>
      </button>
    </div>
  );
};

export default JingleBellsAudio;
