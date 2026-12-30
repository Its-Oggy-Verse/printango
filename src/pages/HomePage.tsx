import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import { ScrambleTextPlugin } from 'gsap/ScrambleTextPlugin';
import { CustomEase } from 'gsap/CustomEase';
import Lenis from 'lenis';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Plus,
  X,
} from 'lucide-react';
import CircularGallery, { type CircularGalleryHandle } from '../components/CircularGallery';
import ClickSpark from '../components/ClickSpark';
import GlareHover from '../components/GlareHover';
import Printer3DHero, { type Printer3DHandle } from '../components/Printer3DHero';
import './HomePage.css';

gsap.registerPlugin(
  ScrollTrigger,
  SplitText,
  ScrambleTextPlugin,
  CustomEase
);

CustomEase.create('ptSilk', '0.22, 1, 0.36, 1');

interface HomePageProps {
  onReplayIntro: () => void;
  introActive?: boolean;
}

const LOGIN_URL = 'https://printangosmvitm.onrender.com/login';

const STATS = [
  { value: 0, suffix: '', label: 'Line Waiting', prefix: '' },
  { value: 2, suffix: ' min', label: 'Avg Booking', prefix: '<' },
  { value: 100, suffix: '%', label: 'Online Pay', prefix: '' },
  { value: 24, suffix: '/7', label: 'Upload Anytime', prefix: '' },
];

const PHOSPHOR_STEPS = [
  {
    num: '01',
    word: 'PDF',
    copy: 'Sign in from your phone and upload documents, slides, or notes in seconds.',
    meta: 'STEP 01 / 04 · SIGN IN & UPLOAD',
  },
  {
    num: '02',
    word: 'OPT',
    copy: 'Pick B&W or vibrant color, paper size, duplex, and exact copy count.',
    meta: 'STEP 02 / 04 · PRINT OPTIONS',
  },
  {
    num: '03',
    word: 'UPI',
    copy: 'See the exact upfront total and pay online — your order hits the shop live.',
    meta: 'STEP 03 / 04 · INSTANT CHECKOUT',
  },
  {
    num: '04',
    word: 'GO!',
    copy: 'Save time and effort — walk in only when your prints are printed and waiting.',
    meta: 'STEP 04 / 04 · READY FOR PICKUP',
  },
];

interface TeamMember {
  name: string;
  role: string;
  code: string;
  cardNo: string;
  bio: string;
  skills: string[];
  photo: string;
  accent: string;
  accentSoft: string;
  frameGrad: string;
}

const TEAM: TeamMember[] = [
  {
    name: 'Aditya',
    role: 'Backend & Order Flow',
    code: '01',
    cardNo: '#001',
    bio: 'Handles the backend, file uploads, and live order queue so print jobs reach the shop right after payment.',
    skills: ['Backend', 'File Uploads', 'Order Queue'],
    photo: '/assets/team/card/aditya.jpg',
    accent: '#0284c7',
    accentSoft: '#e0f2fe',
    frameGrad: 'linear-gradient(145deg, #38bdf8 0%, #0284c7 48%, #0c4a6e 100%)',
  },
  {
    name: 'Dheeraj D Kini',
    role: 'UI Design & Animations',
    code: '02',
    cardNo: '#002',
    bio: 'Designed the Printango layout, origami penguin logo, intro sequence, and smooth scroll animations across mobile and desktop.',
    skills: ['UI Design', 'Motion', 'Branding'],
    photo: '/assets/team/card/dheeraj.jpg',
    accent: '#d9161b',
    accentSoft: '#fee2e2',
    frameGrad: 'linear-gradient(145deg, #fb7185 0%, #d9161b 50%, #7f1d1d 100%)',
  },
  {
    name: 'Ankith',
    role: 'Frontend & Booking UI',
    code: '03',
    cardNo: '#003',
    bio: 'Built the web interface, print option forms, and mobile-friendly screens for quick document booking.',
    skills: ['Frontend', 'Booking UI', 'Responsive Design'],
    photo: '/assets/team/card/ankith.jpg',
    accent: '#d97706',
    accentSoft: '#fef3c7',
    frameGrad: 'linear-gradient(145deg, #fcd34d 0%, #f59e0b 52%, #92400e 100%)',
  },
  {
    name: 'Dhyan',
    role: 'Integration & Deployment',
    code: '04',
    cardNo: '#004',
    bio: 'Manages print shop coordination, testing, and live hosting so students can book prints reliably anytime.',
    skills: ['Integration', 'Testing', 'Deployment'],
    photo: '/assets/team/card/dhyan.jpg',
    accent: '#12263c',
    accentSoft: '#e2e8f0',
    frameGrad: 'linear-gradient(145deg, #64748b 0%, #1e3a5f 52%, #0f172a 100%)',
  },
];

const FAQS = [
  {
    question: 'What is Printango SMVITM?',
    answer:
      'Printango SMVITM is a printout booking platform built for SMVITM students and faculty. Upload a document, choose B&W or color options, pay online, and pick up from the campus print shop.',
  },
  {
    question: 'Who can use Printango?',
    answer:
      'Printango is built exclusively for SMVITM students and faculty and is tailored for the campus print shop at SMVITM Bantakal.',
  },
  {
    question: 'What can I book on Printango?',
    answer:
      'You can book document printouts, color prints, duplex sheets, and presentation slides — choosing your exact options before arriving at the counter.',
  },
  {
    question: 'How does payment work?',
    answer:
      'You review the exact price before submitting, pay online securely, and the print shop receives your order right away.',
  },
];

export const HomePage: React.FC<HomePageProps> = ({ onReplayIntro, introActive = false }) => {
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [activeMember, setActiveMember] = useState<number | null>(null);
  const [galleryIndex, setGalleryIndex] = useState<number>(0);
  const [menuOpen, setMenuOpen] = useState<boolean>(false);
  const [activeStep, setActiveStep] = useState<number>(0);
  const [showTopBtn, setShowTopBtn] = useState(false);
  const [isMobileView, setIsMobileView] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth <= 680 : false
  );

  useEffect(() => {
    const onResize = () => setIsMobileView(window.innerWidth <= 680);
    window.addEventListener('resize', onResize, { passive: true });
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const progressRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLElement | null>(null);
  const aboutLayerRef = useRef<HTMLDivElement | null>(null);
  const splitLeftRef = useRef<HTMLDivElement | null>(null);
  const splitRightRef = useRef<HTMLDivElement | null>(null);
  const wordRef = useRef<HTMLHeadingElement | null>(null);
  const printerRef = useRef<Printer3DHandle | null>(null);
  const marqueeRef = useRef<HTMLDivElement | null>(null);
  const teamSectionRef = useRef<HTMLElement | null>(null);
  const galleryControlRef = useRef<CircularGalleryHandle | null>(null);
  const modalOpenScrollRef = useRef<number>(0);
  const lastStepRef = useRef<number>(0);

  const galleryItems = useMemo(
    () =>
      TEAM.map((m) => ({
        image: m.photo,
        text: m.name,
        description: m.role,
        alt: `${m.name} — ${m.role}`,
      })),
    []
  );

  const scrollToSection = (id: string) => {
    setMenuOpen(false);
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleFaqSpotlight = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    const rect = el.getBoundingClientRect();
    el.style.setProperty('--sx', `${e.clientX - rect.left}px`);
    el.style.setProperty('--sy', `${e.clientY - rect.top}px`);
  };

  useEffect(() => {
    const onScroll = () => setShowTopBtn(window.scrollY > 420);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Scramble Phosphor giant step word whenever activeStep changes
  useEffect(() => {
    if (introActive || !wordRef.current) return;
    const targetWord = PHOSPHOR_STEPS[activeStep].word;
    gsap.to(wordRef.current, {
      duration: 0.36,
      overwrite: true,
      scrambleText: {
        text: targetWord,
        chars: '01PRINT',
        speed: 0.6,
        revealDelay: 0.08,
      },
    });
  }, [activeStep, introActive]);

  const openMember = useCallback((idx: number) => {
    modalOpenScrollRef.current = window.scrollY;
    setActiveMember(idx);
  }, []);

  const closeMember = useCallback(() => {
    setActiveMember(null);
  }, []);

  const stepMember = useCallback((dir: 1 | -1) => {
    setActiveMember((prev) => {
      if (prev === null) return null;
      return (prev + dir + TEAM.length) % TEAM.length;
    });
  }, []);

  useEffect(() => {
    if (activeMember === null) return;

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeMember();
      if (e.key === 'ArrowRight') stepMember(1);
      if (e.key === 'ArrowLeft') stepMember(-1);
    };

    const onScroll = () => {
      if (Math.abs(window.scrollY - modalOpenScrollRef.current) > 48) {
        closeMember();
      }
    };

    window.addEventListener('keydown', onKey);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('scroll', onScroll);
    };
  }, [activeMember, closeMember, stepMember]);

  // Master GSAP + Lenis Choreography
  useEffect(() => {
    if (introActive) return;
    const root = rootRef.current;
    if (!root) return;

    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (reduced) {
      root
        .querySelectorAll<HTMLElement>('.pt-faq-row, .pt-cta-card')
        .forEach((el) => {
          el.style.opacity = '1';
          el.style.transform = 'none';
        });
      return;
    }

    ScrollTrigger.config({ ignoreMobileResize: true });

    const ctx = gsap.context(() => {
      let lenis: Lenis | null = null;
      let onTick: ((time: number) => void) | null = null;
      const isFinePointer = window.matchMedia?.('(pointer: fine)').matches ?? false;
      if (isFinePointer) {
        lenis = new Lenis({
          duration: 1.05,
          easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
          smoothWheel: true,
        });
        lenis.on('scroll', ScrollTrigger.update);
        onTick = (time: number) => lenis?.raf(time * 1000);
        gsap.ticker.add(onTick);
        gsap.ticker.lagSmoothing(0);
      }

      // Top 3px scroll progress rail
      if (progressRef.current) {
        gsap.fromTo(
          progressRef.current,
          { scaleX: 0 },
          {
            scaleX: 1,
            ease: 'none',
            scrollTrigger: {
              trigger: root,
              start: 'top top',
              end: 'bottom bottom',
              scrub: 0.12,
            },
          }
        );
      }

      // Opening Live App Hero entrance (fires cleanly right after Printango intro finishes!)
      const splits: SplitText[] = [];
      const heroStmt = root.querySelector<HTMLElement>('.pt-ph-about-text');
      if (heroStmt) {
        const stSplit = new SplitText(heroStmt, { type: 'words' });
        splits.push(stSplit);
        gsap.fromTo(
          stSplit.words,
          { yPercent: 85, opacity: 0 },
          {
            yPercent: 0,
            opacity: 1,
            duration: 0.72,
            stagger: 0.045,
            ease: 'ptSilk',
          }
        );
      }

      gsap.fromTo(
        '.pt-hero-copy-fade',
        { y: 20, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.65,
          stagger: 0.08,
          delay: 0.14,
          ease: 'ptSilk',
        }
      );

      // Cool staggered spring pop-up for the 6 editorial ink sketches!
      gsap.fromTo(
        '.pt-sk',
        { scale: 0.45, y: 26, opacity: 0 },
        {
          scale: 1,
          y: 0,
          opacity: 1,
          duration: 0.72,
          stagger: 0.08,
          delay: 0.14,
          ease: 'back.out(1.6)',
        }
      );

      // 1. PHOSPHOR SPLIT STAGE: Statement -> 3D Printer Left + 4 Step Panels Right (100% Reversible!)
      if (stageRef.current && aboutLayerRef.current && splitLeftRef.current && splitRightRef.current) {
        ScrollTrigger.create({
          trigger: stageRef.current,
          start: 'top top',
          end: '+=2400',
          pin: true,
          scrub: 0.35,
          anticipatePin: 1,
          invalidateOnRefresh: true,
          onUpdate: (self) => {
            const prog = self.progress;
            const entry = Math.max(0, Math.min(1, prog / 0.24));
            const eEase = 1 - Math.pow(1 - entry, 3);
            const isMobile = window.innerWidth <= 860;

            if (aboutLayerRef.current) {
              aboutLayerRef.current.style.opacity = (1 - entry * 1.18).toFixed(3);
              aboutLayerRef.current.style.transform = `scale(${(1 - entry * 0.14).toFixed(3)})`;
              aboutLayerRef.current.style.filter = `blur(${(entry * 7).toFixed(1)}px)`;
              aboutLayerRef.current.style.pointerEvents = entry > 0.35 ? 'none' : 'auto';
            }

            if (splitLeftRef.current) {
              splitLeftRef.current.style.transform = isMobile
                ? `translate3d(0, ${(-100 + eEase * 100).toFixed(2)}%, 0)`
                : `translate3d(${(-100 + eEase * 100).toFixed(2)}%, 0, 0)`;
            }

            if (splitRightRef.current) {
              splitRightRef.current.style.transform = isMobile
                ? `translate3d(0, ${(104 - eEase * 104).toFixed(2)}%, 0)`
                : `translate3d(${(104 - eEase * 104).toFixed(2)}%, 0, 0)`;
            }

            // Printing progress synced across all 4 Phosphor steps
            const printP = Math.max(0, Math.min(1, (prog - 0.22) / 0.75));
            printerRef.current?.setProgress(printP);

            const stepIdx = Math.min(3, Math.floor(printP * 4));
            if (stepIdx !== lastStepRef.current) {
              lastStepRef.current = stepIdx;
              setActiveStep(stepIdx);
            }
          },
        });
      }

      // Live stats count-up
      gsap.utils.toArray<HTMLElement>('.pt-stat-num').forEach((el) => {
        const target = Number(el.dataset.target || 0);
        const prefix = el.dataset.prefix || '';
        const suffix = el.dataset.suffix || '';
        const obj = { val: 0 };
        gsap.to(obj, {
          val: target,
          duration: 1.15,
          ease: 'power2.out',
          scrollTrigger: {
            trigger: '.pt-stats-band',
            start: 'top 92%',
            once: true,
          },
          onUpdate: () => {
            el.textContent = `${prefix}${Math.round(obj.val)}${suffix}`;
          },
        });
      });

      // Velocity-skew marquee divider
      if (marqueeRef.current) {
        const skewTo = gsap.quickTo(marqueeRef.current, 'skewX', {
          duration: 0.32,
          ease: 'power3.out',
        });
        ScrollTrigger.create({
          trigger: marqueeRef.current,
          start: 'top bottom',
          end: 'bottom top',
          onUpdate: (self) => {
            const v = gsap.utils.clamp(-12, 12, self.getVelocity() * 0.0045);
            skewTo(-v);
          },
        });
      }

      // Section heading SplitText reveals
      gsap.utils.toArray<HTMLElement>('.pt-sec-title').forEach((heading) => {
        const targetSpan = heading.querySelector<HTMLElement>('.pt-sec-mask > span');
        if (!targetSpan) return;
        const split = new SplitText(targetSpan, { type: 'words' });
        splits.push(split);
        gsap.set(targetSpan, { y: '0%' });
        gsap.fromTo(
          split.words,
          { yPercent: 115, opacity: 0 },
          {
            yPercent: 0,
            opacity: 1,
            duration: 0.72,
            stagger: 0.06,
            ease: 'ptSilk',
            scrollTrigger: {
              trigger: heading,
              start: 'top 90%',
              once: true,
            },
          }
        );
      });

      // 2. MEET THE TEAM — Scroll-Pinned Circular Gallery (turns all 4 first, then releases!)
      if (teamSectionRef.current) {
        ScrollTrigger.create({
          trigger: teamSectionRef.current,
          start: 'top top',
          end: '+=1550',
          pin: true,
          scrub: 0.45,
          anticipatePin: 1,
          invalidateOnRefresh: true,
          onUpdate: (self) => {
            galleryControlRef.current?.setPosition(self.progress * (TEAM.length - 1));
          },
        });
      }

      // 3. FAQ — Animated List (ScrollTrigger.batch wave)
      gsap.set('.pt-faq-row', { y: 34, opacity: 0, scale: 0.96 });
      ScrollTrigger.batch('.pt-faq-row', {
        start: 'top 90%',
        once: true,
        onEnter: (batch) => {
          gsap.to(batch, {
            y: 0,
            opacity: 1,
            scale: 1,
            duration: 0.58,
            stagger: 0.09,
            ease: 'back.out(1.3)',
            overwrite: true,
          });
        },
      });

      // 4. Final CTA reveal + ScrollFloat chars + ScrambleText tag
      gsap.fromTo(
        '.pt-cta-card',
        { y: 40, scale: 0.93, opacity: 0 },
        {
          y: 0,
          scale: 1,
          opacity: 1,
          duration: 0.78,
          ease: 'back.out(1.3)',
          scrollTrigger: {
            trigger: '.pt-cta-card',
            start: 'top 92%',
            once: true,
          },
        }
      );

      const ctaHeading = root.querySelector<HTMLElement>('.pt-cta-float');
      if (ctaHeading) {
        const ctaSplit = new SplitText(ctaHeading, { type: 'chars,words' });
        splits.push(ctaSplit);
        gsap.fromTo(
          ctaSplit.chars,
          { yPercent: 110, scaleY: 1.75, scaleX: 0.75, opacity: 0 },
          {
            yPercent: 0,
            scaleY: 1,
            scaleX: 1,
            opacity: 1,
            duration: 0.72,
            stagger: 0.024,
            ease: 'back.out(1.5)',
            scrollTrigger: {
              trigger: '.pt-cta-card',
              start: 'top 86%',
              once: true,
            },
          }
        );
      }

      const ctaTag = root.querySelector<HTMLElement>('.pt-cta-scramble');
      if (ctaTag) {
        gsap.to(ctaTag, {
          duration: 0.95,
          scrambleText: {
            text: 'PRINTANGO SMVITM',
            chars: 'PRINT01',
            revealDelay: 0.15,
            speed: 0.6,
          },
          scrollTrigger: {
            trigger: '.pt-cta-card',
            start: 'top 90%',
            once: true,
          },
        });
      }

      return () => {
        splits.forEach((s) => s.revert());
        if (onTick) gsap.ticker.remove(onTick);
        lenis?.destroy();
      };
    }, root);

    const refreshId = window.setTimeout(() => ScrollTrigger.refresh(), 120);
    return () => {
      window.clearTimeout(refreshId);
      ctx.revert();
    };
  }, [introActive]);

  const currentMember = activeMember !== null ? TEAM[activeMember] : null;
  const focusedMember = TEAM[galleryIndex] || TEAM[0];
  const stepData = PHOSPHOR_STEPS[activeStep];

  return (
    <div ref={rootRef} className="pt-root">
      {!introActive && <ClickSpark />}

      {/* Top 3px Scroll Progress Rail */}
      <div className="pt-progress" aria-hidden="true">
        <div ref={progressRef} className="pt-progress-bar" />
      </div>

      {/* Phosphor Minimal Top Navigation */}
      <header className="pt-ph-nav">
        <a
          href="#hero"
          className="pt-ph-brand"
          onClick={(e) => {
            e.preventDefault();
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
        >
          <img
            src="/assets/printango-p-logo.png"
            alt="Printango logo"
            className="pt-brand-icon"
          />
          <span className="pt-ph-logo">
            <b>P</b>RINTANGO
          </span>
        </a>

        {/* Centered Phosphor Notched Menu Tab */}
        <nav className={`pt-ph-menu${menuOpen ? ' open' : ''}`} aria-label="Main">
          <button
            type="button"
            className="pt-ph-menu-tab"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((o) => !o)}
          >
            <span className="pt-ph-burger" aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
            <span>Menu</span>
          </button>

          <div className="pt-ph-menu-drop">
            <button type="button" onClick={() => scrollToSection('hero')}>
              <span>/ Print Stage</span>
              <span>01</span>
            </button>
            <button type="button" onClick={() => scrollToSection('team')}>
              <span>/ Meet the Team</span>
              <span>02</span>
            </button>
            <button type="button" onClick={() => scrollToSection('faq')}>
              <span>/ Questions</span>
              <span>03</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                onReplayIntro();
              }}
            >
              <span>/ Replay Intro</span>
              <span>↻</span>
            </button>
          </div>
        </nav>

        <div className="pt-ph-right">
          <a href={LOGIN_URL} className="pt-ph-login">
            <span>Login</span>
            <ArrowRight size={14} />
          </a>
        </div>
      </header>

      <main className="pt-main">
        {/* 1. PHOSPHOR SPLIT STAGE: Statement -> Scroll-Driven 3D Printer Left + 4 Panels Right */}
        <section ref={stageRef} id="hero" className="pt-ph-stage">
          <div className="pt-ph-ambient" aria-hidden="true" />

          {/* Opening Claude Editorial Sketch Landing (Inter font + 6 floating hand-drawn sketches) */}
          <div ref={aboutLayerRef} className="pt-ph-about">
            <svg className="pt-sk pt-sk--paper" viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="11" y="9" width="22" height="28" rx="3" fill="#faf8f3" />
              <path d="M16 17h12M16 23h12M16 29h7" stroke="#0284c7" />
              <path d="M15 37v3a2 2 0 0 0 2 2h18a2 2 0 0 0 2-2V15a2 2 0 0 0-2-2h-2" />
            </svg>
            <svg className="pt-sk pt-sk--coin" viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
              <circle cx="24" cy="24" r="15" fill="#faf8f3" />
              <circle cx="24" cy="24" r="11" strokeDasharray="3 3" opacity="0.5" />
              <path d="M19 18h10M19 22h10M19 22c4 0 5.5 1.5 5.5 3.5S22.5 28 19 28l7 5" stroke="#12263c" />
            </svg>
            <svg className="pt-sk pt-sk--plane" viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" aria-hidden="true">
              <path d="M40 10L8 22l12 5 5 11 15-28z" fill="#faf8f3" />
              <path d="M20 27l19-16" />
            </svg>
            <svg className="pt-sk pt-sk--check" viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="8" y="13" width="32" height="22" rx="6" fill="#faf8f3" />
              <path d="M17 24l5 5 10-10" stroke="#059669" strokeWidth="2.2" />
            </svg>
            <svg className="pt-sk pt-sk--phone" viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="15" y="6" width="18" height="36" rx="4" fill="#faf8f3" />
              <path d="M21 36h6" />
              <path d="M24 14v12M19 21l5 5 5-5" stroke="#0284c7" />
            </svg>
            <svg className="pt-sk pt-sk--printer" viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M15 17V10h18v7" fill="#faf8f3" />
              <rect x="8" y="17" width="32" height="15" rx="4" fill="#faf8f3" />
              <rect x="15" y="26" width="18" height="12" rx="2" fill="#faf8f3" />
              <path d="M19 31h10M19 34h7" stroke="#0284c7" />
              <circle cx="34" cy="22" r="1.5" fill="#d9161b" stroke="none" />
            </svg>

            <h1 className="pt-ph-about-text pt-ed-title">
              Printouts, without the <em>counter wait.</em>
            </h1>
            <p className="pt-ed-sub pt-hero-copy-fade">
              Upload from your phone, pay online, and pick up ready sheets —
              no queue between lectures.
            </p>
            <div className="pt-ph-about-actions pt-hero-copy-fade">
              <span className="pt-ph-scroll-pill">↓ Scroll down to start 3D printing</span>
            </div>
          </div>

          {/* Left Half: 3D Printango Printer (Replaces Phosphor's 3D TV!) */}
          <div ref={splitLeftRef} className="pt-ph-left">
            <Printer3DHero controlRef={printerRef} />
          </div>

          {/* Right Half: Phosphor 4-Step Editorial Panel with //// Slashes */}
          <div ref={splitRightRef} className="pt-ph-right-panel">
            <div className="pt-ph-label">/ How Printango works</div>
            <div className="pt-ph-rule">
              <span className="pt-ph-slashes" aria-hidden="true">
                {[0, 1, 2, 3].map((idx) => (
                  <i key={idx} className={idx <= activeStep ? 'on' : ''} />
                ))}
              </span>
            </div>

            <div className="pt-ph-rule2" />
            <div className="pt-ph-body">
              <span className="pt-ph-num">{stepData.num}</span>
              <div>
                <h2 ref={wordRef} className="pt-ph-word">
                  {stepData.word}
                </h2>
                <p className="pt-ph-copy">{stepData.copy}</p>
              </div>
            </div>

            <div className="pt-ph-foot">
              <span>{stepData.meta}</span>
              <span>SCROLL ↓</span>
            </div>
          </div>
        </section>

        {/* LIVE STATS STRIP */}
        <div className="pt-stats-band">
          <GlareHover className="pt-stats" glareColor="rgba(44, 183, 240, 0.24)">
            {STATS.map((s) => (
              <div key={s.label} className="pt-stat">
                <strong
                  className="pt-stat-num"
                  data-target={s.value}
                  data-prefix={s.prefix}
                  data-suffix={s.suffix}
                >
                  {s.prefix}
                  {s.value}
                  {s.suffix}
                </strong>
                <span>{s.label}</span>
              </div>
            ))}
          </GlareHover>
        </div>

        {/* VELOCITY SKEW MARQUEE */}
        <div ref={marqueeRef} className="pt-marquee" aria-hidden="true">
          <div className="pt-marquee-track">
            {Array.from({ length: 4 }).map((_, i) => (
              <React.Fragment key={i}>
                <span>B&amp;W Printouts</span>
                <i className="dot-cyan">✦</i>
                <span>Color Prints</span>
                <i className="dot-red">✦</i>
                <span>Duplex</span>
                <i className="dot-amber">✦</i>
                <span>Pay Online</span>
                <i className="dot-cyan">✦</i>
                <span>Save Time</span>
                <i className="dot-red">✦</i>
              </React.Fragment>
            ))}
          </div>
        </div>

        {/* 2. MEET THE TEAM — Kept As-Is: Scroll-Pinned Official <CircularGallery /> */}
        <section ref={teamSectionRef} id="team" className="pt-section pt-team-sec">
          <div className="pt-sec-head pt-team-head">
            <span className="pt-eyebrow">Built by Students</span>
            <h2 className="pt-sec-title">
              <span className="pt-mask pt-sec-mask">
                <span>Meet the team</span>
              </span>
            </h2>
            <p className="pt-sec-sub">
              Scroll to turn through all 4 builders — tap any portrait to open their full card.
            </p>
          </div>

          <div className="pt-cg-wrap">
            <CircularGallery
              items={galleryItems}
              controlRef={galleryControlRef}
              captureWheel={false}
              bend={isMobileView ? 0.75 : 2.5}
              textColor="#12263c"
              borderRadius={0.06}
              itemSize={isMobileView ? 1.18 : 0.95}
              itemAspect={0.8}
              gap={isMobileView ? 0.22 : 0.28}
              wave={isMobileView ? 0.45 : 0.85}
              fadeEdges={isMobileView ? 0.03 : 0.1}
              shadow={0.22}
              scrollSpeed={1.9}
              scrollEase={0.08}
              autoScroll={0}
              snap={false}
              openOnClick={false}
              onActiveChange={(idx) => setGalleryIndex(idx)}
              onItemClick={(_, idx) => openMember(idx)}
            />
          </div>

          <div className="pt-cg-bar pt-star-border-light">
            <div className="pt-cg-info">
              <span
                className="pt-cg-dot"
                style={{ backgroundColor: focusedMember.accent }}
              />
              <div>
                <strong>{focusedMember.name}</strong>
                <small>{focusedMember.role}</small>
              </div>
            </div>

            <div className="pt-cg-progress" aria-label={`Member ${galleryIndex + 1} of ${TEAM.length}`}>
              {TEAM.map((m, i) => (
                <span
                  key={m.name}
                  className={`pt-cg-pip${i === galleryIndex ? ' active' : ''}`}
                  style={i === galleryIndex ? { backgroundColor: m.accent } : undefined}
                />
              ))}
            </div>

            <button
              type="button"
              className="pt-btn pt-btn--outline"
              onClick={() => openMember(galleryIndex)}
            >
              <span>View Profile</span>
              <ArrowRight size={14} />
            </button>
          </div>
        </section>

        {/* 3. FAQ — Kept As-Is: Animated List + Spotlight Card Glow */}
        <section id="faq" className="pt-section pt-faq-sec">
          <div className="pt-sec-head">
            <span className="pt-eyebrow">FAQ</span>
            <h2 className="pt-sec-title">
              <span className="pt-mask pt-sec-mask">
                <span>Questions, answered.</span>
              </span>
            </h2>
          </div>

          <div className="pt-faq-list">
            {FAQS.map((faq, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div
                  key={faq.question}
                  className={`pt-faq-row${isOpen ? ' open' : ''}`}
                  onPointerMove={handleFaqSpotlight}
                >
                  <button
                    type="button"
                    className="pt-faq-trigger"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                  >
                    <span>{faq.question}</span>
                    <Plus size={20} className="pt-faq-plus" aria-hidden="true" />
                  </button>
                  <div className="pt-faq-body">
                    <div className="pt-faq-body-inner">
                      <p>{faq.answer}</p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* 4. FINAL CTA */}
        <section className="pt-section pt-cta-sec">
          <GlareHover className="pt-cta-card" glareColor="rgba(125, 211, 252, 0.26)">
            <span className="pt-cta-tag pt-shiny-text pt-cta-scramble">Printango SMVITM</span>
            <h2 className="pt-cta-float">Save time and effort.</h2>
            <p>
              Upload your files from your phone, pay online, and pick up when your
              prints are ready at the SMVITM campus shop.
            </p>
          </GlareHover>
        </section>
      </main>

      {/* Clean Minimal Footer */}
      <footer className="pt-footer">
        <span>Printango · Made for SMVITM, Bantakal</span>
        <button type="button" className="pt-footer-link" onClick={onReplayIntro}>
          Replay intro
        </button>
      </footer>

      {/* Smooth Scroll-to-Top Pill */}
      <button
        type="button"
        className={`pt-top-btn${showTopBtn ? ' show' : ''}`}
        onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
        aria-label="Scroll back to top"
      >
        ↑ Top
      </button>

      {/* FULL-SCREEN SPOTLIGHT POPUP MODAL */}
      {currentMember && (
        <div
          className="pt-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={`${currentMember.name} profile`}
          onClick={closeMember}
        >
          <div
            className="pt-modal-card pt-modal-card--poke"
            style={{ '--poke-frame': currentMember.frameGrad } as React.CSSProperties}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="pt-modal-close"
              onClick={closeMember}
              aria-label="Close profile"
            >
              <X size={20} />
            </button>

            <div className="pt-modal-photo-wrap">
              <img
                src={currentMember.photo}
                alt={currentMember.name}
                className="pt-modal-photo"
              />
              <span
                className="pt-modal-badge"
                style={{ backgroundColor: currentMember.accent }}
              >
                MEMBER {currentMember.code}
              </span>
            </div>

            <div className="pt-modal-info">
              <span className="pt-modal-org">PRINTANGO SMVITM · BANTAKAL</span>
              <h3>{currentMember.name}</h3>
              <p className="pt-modal-role" style={{ color: currentMember.accent }}>
                {currentMember.role}
              </p>
              <p className="pt-modal-bio">{currentMember.bio}</p>

              <div className="pt-modal-skills">
                {currentMember.skills.map((skill) => (
                  <span
                    key={skill}
                    className="pt-modal-skill"
                    style={{
                      backgroundColor: currentMember.accentSoft,
                      color: currentMember.accent,
                    }}
                  >
                    {skill}
                  </span>
                ))}
              </div>

              <div className="pt-modal-nav">
                <button
                  type="button"
                  className="pt-modal-arrow"
                  onClick={() => stepMember(-1)}
                  aria-label="Previous team member"
                >
                  <ChevronLeft size={18} />
                  <span>Prev</span>
                </button>
                <span className="pt-modal-count">
                  {activeMember! + 1} / {TEAM.length}
                </span>
                <button
                  type="button"
                  className="pt-modal-arrow"
                  onClick={() => stepMember(1)}
                  aria-label="Next team member"
                >
                  <span>Next</span>
                  <ChevronRight size={18} />
                </button>
              </div>
              <small className="pt-modal-hint">
                Scroll back or tap outside to close
              </small>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default HomePage;
