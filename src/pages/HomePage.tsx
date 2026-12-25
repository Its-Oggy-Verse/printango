import React, { useEffect, useRef, useState } from 'react';
import LocomotiveScroll from 'locomotive-scroll';
import 'locomotive-scroll/locomotive-scroll.css';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import PixelSnow from '../components/PixelSnow';
import HeroKairnPenguin from '../components/HeroKairnPenguin';
import FloatingPrinterShowcase from '../components/FloatingPrinterShowcase';
import TeamSnowflakeCard, { type TeamCardMember } from '../components/TeamSnowflakeCard';
import AnimatedList from '../components/AnimatedList';
import SnowyLogoEffect from '../components/SnowyLogoEffect';
import SurfingPenguin from '../components/SurfingPenguin';
import SnowAccumulationBar from '../components/SnowAccumulationBar';
import JingleBellsAudio from '../components/JingleBellsAudio';
import './HomePage.css';

gsap.registerPlugin(ScrollTrigger);

interface HomePageProps {
  onReplayIntro: () => void;
  introActive?: boolean;
}

const STEPS = [
  {
    num: '01',
    title: 'Log in and find the shop',
    desc: 'Sign in to Printango and open the SMVITM campus print shop.',
  },
  {
    num: '02',
    title: 'Upload your document',
    desc: 'Add your file and choose B&W or color printout, along with paper size and number of copies.',
  },
  {
    num: '03',
    title: 'Pay online',
    desc: 'Check the price and pay before you arrive. The shop gets your job right away.',
  },
  {
    num: '04',
    title: 'Collect your prints',
    desc: 'Walk in when your order is ready and pick it up. Nothing to explain at the counter.',
  },
];

const TEAM: TeamCardMember[] = [
  {
    code: '01',
    initials: 'AN',
    name: 'Aditya Nayak',
    role: 'Lead Developer & System Architect',
    bio: 'Built the kiosk-to-printer pipeline & real-time SMVITM print queue.',
    photo: '/assets/team/aditya.jpg',
    photoPos: '50% 42%',
  },
  {
    code: '02',
    initials: 'DK',
    name: 'Dheeraj D Kini',
    role: 'Creative Media & Brand Assets Lead',
    bio: 'Crafted Printango visual identity, 3D mascot & winter motion.',
    photo: '/assets/team/dheeraj.jpg',
    photoPos: '50% 22%',
  },
  {
    code: '03',
    initials: 'AK',
    name: 'Ankith Suresh Kotian',
    role: 'Front-End Engineer',
    bio: 'Engineered responsive UI, interactions & winter theme polish.',
    photo: '/assets/team/ankith.jpg',
    photoPos: '50% 22%',
  },
  {
    code: '04',
    initials: 'DK',
    name: 'Dhyan Kulal',
    role: 'Product Ideation & QA Lead',
    bio: 'Shaped the student campus flow & end-to-end kiosk QA.',
    photo: '/assets/team/dhyan.jpg',
    photoPos: '50% 24%',
  },
];

const FAQS = [
  {
    question: 'What is Printango SMVITM?',
    answer:
      'Printango SMVITM is a printout booking platform made for SMVITM students and faculty. You upload a document, choose B&W or color printout options, pay online, and collect it from the campus print shop.',
  },
  {
    question: 'Who can use Printango?',
    answer:
      'Printango is built for SMVITM students and faculty and is customised for the campus print shop at SMVITM Bantakal.',
  },
  {
    question: 'What can I book on Printango?',
    answer:
      'You can book document printouts, color prints, and slides, choosing the exact print options you need before you arrive.',
  },
  {
    question: 'How do I collect my prints?',
    answer:
      'Pay online when you place the order, then pick up your prints from the SMVITM print shop when they are ready.',
  },
];

const HERO_WORDS: Array<{ text: string; em?: boolean }> = [
  { text: 'Book' },
  { text: 'Printing' },
  { text: 'Jobs' },
  { text: 'from' },
  { text: 'your' },
  { text: 'home' },
  { text: '&', em: true },
  { text: 'at' },
  { text: 'SMVITM', em: true },
];

export const HomePage: React.FC<HomePageProps> = ({ onReplayIntro, introActive = false }) => {
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const heroRef = useRef<HTMLElement | null>(null);
  const bgImgRef = useRef<HTMLImageElement | null>(null);
  const barRef = useRef<HTMLDivElement | null>(null);
  const mqRef = useRef<HTMLDivElement | null>(null);
  const stepsRef = useRef<HTMLDivElement | null>(null);
  const vinePathRef = useRef<SVGPathElement | null>(null);
  const locoRef = useRef<LocomotiveScroll | null>(null);

  useEffect(() => {
    document.documentElement.classList.add('homepage-scroll-active');
    return () => {
      document.documentElement.classList.remove('homepage-scroll-active');
    };
  }, []);

  // Pure native hardware scroll on mobile/touch (120fps, zero stutter); Locomotive Scroll on desktop
  useEffect(() => {
    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const isMobileTouch =
      typeof window !== 'undefined' &&
      (window.matchMedia?.('(pointer: coarse)').matches || 'ontouchstart' in window || window.innerWidth <= 768);
    if (reducedMotion || isMobileTouch) return;

    ScrollTrigger.config({ ignoreMobileResize: true });

    const locomotive = new LocomotiveScroll({
      lenisOptions: {
        lerp: 0.085,
        duration: 1.25,
        smoothWheel: true,
        wheelMultiplier: 0.95,
      },
      scrollCallback: () => {
        ScrollTrigger.update();
      },
    });
    locoRef.current = locomotive;

    return () => {
      locomotive.destroy();
      locoRef.current = null;
    };
  }, []);

  // GSAP.com-inspired buttery-smooth scrubbed scroll choreography
  useEffect(() => {
    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const root = rootRef.current;
    if (!root) return;

    const vinePath = vinePathRef.current;
    let vineLength = 888;
    if (vinePath && typeof vinePath.getTotalLength === 'function') {
      vineLength = vinePath.getTotalLength();
      vinePath.style.strokeDasharray = `${vineLength}`;
      vinePath.style.strokeDashoffset = reducedMotion ? '0' : `${vineLength}`;
    }

    const isMobilePerf =
      typeof window !== 'undefined' &&
      (window.matchMedia?.('(pointer: coarse)').matches || window.innerWidth <= 768);

    if (reducedMotion || isMobilePerf) {
      root.querySelectorAll<HTMLElement>('.rp-rv').forEach((el) => {
        el.dataset.in = 'true';
      });
      if (vinePath) {
        vinePath.style.strokeDashoffset = '0';
      }
      if (reducedMotion) return;

      // Official GSAP ScrollTrigger lightweight one-shot mobile animations
      // (pure GPU transform + opacity, once: true — smooth 60fps with ZERO scrub lag!)
      ScrollTrigger.config({ ignoreMobileResize: true });
      const ctxMobile = gsap.context(() => {
        // Section headings: crisp upward rise
        gsap.utils.toArray<HTMLElement>('.rp-heading-gsap').forEach((el) => {
          gsap.fromTo(
            el,
            { y: 26, opacity: 0 },
            {
              y: 0,
              opacity: 1,
              duration: 0.65,
              ease: 'power3.out',
              scrollTrigger: { trigger: el, start: 'top 90%', once: true },
            }
          );
        });

        // How Printango Works steps: smooth staggered slide + lift
        const steps = gsap.utils.toArray<HTMLElement>('.rp-step');
        steps.forEach((step, idx) => {
          gsap.fromTo(
            step,
            { x: -16, y: 22, opacity: 0 },
            {
              x: 0,
              y: 0,
              opacity: 1,
              duration: 0.58,
              delay: Math.min(idx * 0.06, 0.18),
              ease: 'power2.out',
              scrollTrigger: { trigger: step, start: 'top 92%', once: true },
            }
          );
        });

        // Snowflake badges: gentle spin-pop
        gsap.utils.toArray<SVGElement>('.rp-sf').forEach((flake) => {
          gsap.fromTo(
            flake,
            { scale: 0.6, rotation: -35, opacity: 0 },
            {
              scale: 1,
              rotation: 0,
              opacity: 1,
              duration: 0.6,
              ease: 'back.out(1.7)',
              scrollTrigger: { trigger: flake, start: 'top 92%', once: true },
            }
          );
        });

        // Team cards: clean soft scale-rise
        gsap.utils.toArray<HTMLElement>('.rp-lanyard-slot').forEach((slot) => {
          gsap.fromTo(
            slot,
            { y: 26, scale: 0.96, opacity: 0 },
            {
              y: 0,
              scale: 1,
              opacity: 1,
              duration: 0.6,
              ease: 'power3.out',
              scrollTrigger: { trigger: slot, start: 'top 92%', once: true },
            }
          );
        });

        // FAQ box & CTA showcase: calm upward lift
        gsap.utils.toArray<HTMLElement>('.rp-faq-list-wrap, .rp-cta').forEach((el) => {
          gsap.fromTo(
            el,
            { y: 24, opacity: 0 },
            {
              y: 0,
              opacity: 1,
              duration: 0.65,
              ease: 'power3.out',
              scrollTrigger: { trigger: el, start: 'top 90%', once: true },
            }
          );
        });
      }, root);

      return () => ctxMobile.revert();
    }

    const ctx = gsap.context(() => {
      // 1. Top 3px red scroll progress bar (#bar)
      if (barRef.current) {
        gsap.to(barRef.current, {
          scaleX: 1,
          ease: 'none',
          scrollTrigger: {
            trigger: root,
            start: 'top top',
            end: 'bottom bottom',
            scrub: 0.15,
          },
        });
      }

      // 2. Smooth scrubbed snowy alpine background zoom parallax
      if (bgImgRef.current) {
        gsap.to(bgImgRef.current, {
          scale: 1.1,
          ease: 'none',
          scrollTrigger: {
            trigger: root,
            start: 'top top',
            end: 'bottom bottom',
            scrub: 0.95,
          },
        });
      }

      // 3. Hero 3D Penguin smooth parallax float + hero fade-out on scroll
      gsap.to('.rp-hero-penguin', {
        y: -75,
        scale: 1.06,
        ease: 'none',
        scrollTrigger: {
          trigger: '#hero',
          start: 'top top',
          end: 'bottom top',
          scrub: 0.65,
        },
      });

      if (heroRef.current) {
        gsap.to(heroRef.current, {
          opacity: 0.08,
          y: -26,
          ease: 'none',
          scrollTrigger: {
            trigger: heroRef.current,
            start: 'top top',
            end: 'bottom top',
            scrub: 0.45,
          },
        });
      }

      // 4. Outlined Playfair Display marquee — scroll-scrubbed glide + velocity skew
      if (mqRef.current) {
        const skewTo = gsap.quickTo(mqRef.current, 'skewX', {
          duration: 0.38,
          ease: 'power3.out',
        });

        gsap.fromTo(
          mqRef.current,
          { xPercent: 0 },
          {
            xPercent: -28,
            ease: 'none',
            scrollTrigger: {
              trigger: '.rp-mq',
              start: 'top bottom',
              end: 'bottom top',
              scrub: 0.7,
              onUpdate: (self) => {
                const skew = gsap.utils.clamp(-12, 12, self.getVelocity() * 0.0045);
                skewTo(skew);
              },
            },
          }
        );
      }

      // 5. Section headings smooth GSAP scrubbed slide-up & focus reveal
      gsap.utils.toArray<HTMLElement>('.rp-heading-gsap').forEach((el) => {
        gsap.fromTo(
          el,
          { y: 44, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.9,
            ease: 'power3.out',
            scrollTrigger: {
              trigger: el,
              start: 'top 88%',
              once: true,
            },
          }
        );
      });

      // 6. Scroll-drawn wavy frost vine (#vine)
      if (vinePath && stepsRef.current) {
        gsap.to(vinePath, {
          strokeDashoffset: 0,
          ease: 'none',
          scrollTrigger: {
            trigger: stepsRef.current,
            start: 'top 80%',
            end: 'bottom 45%',
            scrub: 0.5,
          },
        });
      }

      // 7. How It Works step cards — scrubbed 3D perspective unfold + bouncy snowflakes
      gsap.utils.toArray<HTMLElement>('.rp-step').forEach((step) => {
        gsap.fromTo(
          step,
          { y: 52, opacity: 0.15, scale: 0.95, rotateX: 10, transformPerspective: 1100 },
          {
            y: 0,
            opacity: 1,
            scale: 1,
            rotateX: 0,
            ease: 'none',
            scrollTrigger: {
              trigger: step,
              start: 'top 94%',
              end: 'top 56%',
              scrub: 0.65,
            },
          }
        );

        const flake = step.querySelector<SVGElement>('.rp-sf');
        if (flake) {
          gsap.fromTo(
            flake,
            { scale: 0, rotation: -55 },
            {
              scale: 1,
              rotation: 0,
              duration: 1.1,
              delay: 0.1,
              ease: 'back.out(1.85)',
              scrollTrigger: {
                trigger: step,
                start: 'top 86%',
                once: true,
              },
            }
          );
        }
      });

      // 8. Meet the Team HoloCards — GSAP.com 3D fan-spread unfold on desktop + smooth rise
      const mmTeam = gsap.matchMedia();
      mmTeam.add('(min-width: 981px)', () => {
        gsap.utils.toArray<HTMLElement>('.rp-holo-member').forEach((card, i) => {
          const spreadX = (i - 1.5) * -36;
          const rotZ = (i - 1.5) * -5;
          gsap.fromTo(
            card,
            { x: spreadX, y: 46, rotation: rotZ, opacity: 0.2, scale: 0.92 },
            {
              x: 0,
              y: 0,
              rotation: 0,
              opacity: 1,
              scale: 1,
              ease: 'power2.out',
              scrollTrigger: {
                trigger: '.rp-team',
                start: 'top 90%',
                end: 'top 42%',
                scrub: 0.85,
              },
            }
          );
        });
      });

      mmTeam.add('(max-width: 980px)', () => {
        gsap.utils.toArray<HTMLElement>('.rp-holo-member').forEach((card, i) => {
          gsap.fromTo(
            card,
            { y: 40, opacity: 0 },
            {
              y: 0,
              opacity: 1,
              duration: 0.75,
              delay: i * 0.08,
              ease: 'power3.out',
              scrollTrigger: {
                trigger: card,
                start: 'top 88%',
                once: true,
              },
            }
          );
        });
      });

      // 9. FAQ items — staggered elastic slide-in (once: true so clicking never hides them)
      gsap.utils.toArray<HTMLElement>('.rp-q').forEach((item, i) => {
        gsap.fromTo(
          item,
          { y: 32, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.65,
            delay: i * 0.07,
            ease: 'power3.out',
            scrollTrigger: {
              trigger: '.rp-faq',
              start: 'top 86%',
              once: true,
            },
          }
        );
      });

      // 10. Bottom "Skip the queue." section — blooming snowflake + scrubbed 2D Printer rise
      const ctaFlake = root.querySelector<SVGElement>('#go .rp-sf');
      if (ctaFlake) {
        gsap.fromTo(
          ctaFlake,
          { scale: 0, rotation: -65 },
          {
            scale: 1,
            rotation: 0,
            duration: 1.15,
            ease: 'back.out(1.8)',
            scrollTrigger: {
              trigger: '#go',
              start: 'top 82%',
              once: true,
            },
          }
        );
      }

      gsap.fromTo(
        '.rp-printer-stage',
        { y: 64, scale: 0.9, opacity: 0.15 },
        {
          y: 0,
          scale: 1,
          opacity: 1,
          ease: 'none',
          scrollTrigger: {
            trigger: '.rp-printer-stage',
            start: 'top 95%',
            end: 'top 52%',
            scrub: 0.75,
          },
        }
      );
    }, rootRef);

    ScrollTrigger.refresh();
    return () => ctx.revert();
  }, []);

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (!el) return;
    if (locoRef.current) {
      locoRef.current.scrollTo(el, { duration: 1.25 });
    } else {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  let charIdx = 0;

  return (
    <div ref={rootRef} className="rp-root" data-page="printango-snowflake-poppy">
      {/* Reusable Detailed 6-Pointed Crystalline Snowflake Symbol (#snow) */}
      <svg
        width="0"
        height="0"
        style={{ position: 'absolute', width: 0, height: 0, overflow: 'hidden' }}
        aria-hidden="true"
      >
        <defs>
          <radialGradient id="sfPlateGrad" cx="50%" cy="40%" r="60%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.98" />
            <stop offset="65%" stopColor="#d8effe" stopOpacity="0.92" />
            <stop offset="100%" stopColor="#8ec4ec" stopOpacity="0.82" />
          </radialGradient>

          <g id="snow">
            <polygon
              points="50,24 72.5,37 72.5,63 50,76 27.5,63 27.5,37"
              fill="url(#sfPlateGrad)"
              stroke="#1f639a"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            {[0, 60, 120, 180, 240, 300].map((deg) => (
              <g key={deg} transform={`rotate(${deg} 50 50)`}>
                <line
                  x1="50"
                  y1="50"
                  x2="50"
                  y2="10"
                  stroke="#184e80"
                  strokeWidth="3.6"
                  strokeLinecap="round"
                />
                <line
                  x1="50"
                  y1="50"
                  x2="50"
                  y2="12"
                  stroke="#ffffff"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                />
                <path
                  d="M39 34 L50 26 L61 34"
                  fill="none"
                  stroke="#1c5c94"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M40.5 33 L50 26 L59.5 33"
                  fill="none"
                  stroke="#eef8ff"
                  strokeWidth="1.1"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M42.5 22.5 L50 16.5 L57.5 22.5"
                  fill="none"
                  stroke="#1c5c94"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <polygon
                  points="50,4.5 54,10 50,15.5 46,10"
                  fill="#e6f5ff"
                  stroke="#184e80"
                  strokeWidth="1.6"
                  strokeLinejoin="round"
                />
              </g>
            ))}
            <circle cx="50" cy="50" r="8.5" fill="#122336" stroke="#ffffff" strokeWidth="2" />
            <circle cx="50" cy="50" r="3.2" fill="#bae6fd" />
          </g>
        </defs>
      </svg>

      {/* Top 3px Red Scroll Progress Bar (#bar) */}
      <div ref={barRef} id="bar" className="rp-progress" aria-hidden="true" />

      {/* Fixed Painterly Snowy Winter Backdrop */}
      <div className="rp-bg" aria-hidden="true">
        <img
          ref={bgImgRef}
          src="/assets/ai-workflow-snow.jpg"
          alt=""
          className="rp-bg-img"
        />
        <div className="rp-bg-scrim" />
      </div>

      {/* React Bits <PixelSnow /> Falling Snowflake Effect (lighter on mobile for smooth 60fps) */}
      <PixelSnow
        className="rp-snow-layer"
        color="#8cc4eb"
        variant="snowflake"
        density={typeof window !== 'undefined' && window.innerWidth <= 768 ? 0.24 : 0.5}
        speed={1}
        wind={0.25}
        flakeSize={1}
        pixelSize={typeof window !== 'undefined' && window.innerWidth <= 768 ? 3 : 3}
        glow={typeof window !== 'undefined' && window.innerWidth <= 768 ? 0.2 : 0.8}
        lightMode={true}
        opacity={0.9}
        mouseInteraction={typeof window !== 'undefined' ? window.innerWidth > 768 : true}
      />

      {/* Beloved Surfing Penguin Mascot with Jump & Water Dive SFX */}
      <SurfingPenguin />

      {/* Fixed Navigation Bar with Snowy Frost Printango Wordmark */}
      <nav className="rp-nav" aria-label="Primary navigation">
        <button
          type="button"
          className="rp-logo rp-logo--snowy"
          aria-label="Printango home"
          onClick={() => {
            if (locoRef.current) locoRef.current.scrollTo(0, { duration: 1.2 });
            else window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
        >
          <span className="rp-logo-wordmark">
            <b>Prin</b>
            <i>tango</i>
          </span>
          <SnowyLogoEffect />
        </button>

        <div className="rp-nav-actions">
          <JingleBellsAudio introActive={introActive} />
          <button
            type="button"
            className="rp-btn o rp-btn--sm rp-btn--hide-xs"
            onClick={onReplayIntro}
          >
            Replay Intro
          </button>
          <a
            href="https://printangosmvitm.onrender.com/login"
            className="rp-btn"
            style={{ textDecoration: 'none' }}
          >
            Login
          </a>
        </div>
      </nav>

      <main className="rp-main">
        {/* HERO SECTION — Interactive 3D Puffer Penguin */}
        <header ref={heroRef} className="rp-hero" id="hero">
          <HeroKairnPenguin />

          <h1 aria-label="Book Printing Jobs from your home & at SMVITM">
            {HERO_WORDS.map((word, wIdx) => {
              const letters = word.text.split('').map((ch) => {
                const idx = charIdx++;
                return (
                  <span
                    key={`${wIdx}-${idx}`}
                    className="l"
                    style={{ '--i': idx } as React.CSSProperties}
                  >
                    {ch}
                  </span>
                );
              });

              const wrapped = (
                <span className="w" aria-hidden="true">
                  {letters}
                </span>
              );

              return (
                <React.Fragment key={`${word.text}-${wIdx}`}>
                  {word.em ? <em>{wrapped}</em> : wrapped}
                  {wIdx < HERO_WORDS.length - 1 ? ' ' : ''}
                </React.Fragment>
              );
            })}
          </h1>

          <p className="rp-hero-sub">
            Printango is the print booking platform for SMVITM students and
            faculty. Upload your documents, pay online, and pick up from the
            campus print shop.
          </p>

          <div className="rp-row">
            <button
              type="button"
              className="rp-btn o"
              onClick={() => scrollToSection('how')}
            >
              How it works
            </button>
          </div>

          <div className="rp-hint" aria-hidden="true">
            scroll ↓
          </div>
        </header>

        {/* OUTLINED MARQUEE BAND (.mq) */}
        <div className="rp-mq" aria-hidden="true">
          <div ref={mqRef} className="rp-mq-track">
            {Array.from({ length: 4 }).map((_, i) => (
              <React.Fragment key={i}>
                Printouts<span>•</span>Color Print<span>•</span>Duplex<span>•</span>Pay
                online<span>•</span>Save time<span>•</span>
              </React.Fragment>
            ))}
          </div>
        </div>

        {/* HOW IT WORKS (#how) — Wavy Frost Vine + 4 Blooming Snowflakes */}
        <section id="how" className="rp-section">
          <h2 className="rp-heading-gsap">How Printango works</h2>
          <p className="rp-sub rp-heading-gsap">
            Four steps from your file to your prints — save time and effort at
            the counter.
          </p>

          <div ref={stepsRef} id="steps" className="rp-steps">
            <svg
              id="vine"
              className="rp-vine"
              viewBox="0 0 40 843"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <path
                ref={vinePathRef}
                d="M20 0 S40 110 20 220 S0 330 20 440 S40 550 20 660 S0 770 20 880"
              />
            </svg>

            {STEPS.map((step) => (
              <article key={step.num} className="rp-step">
                <svg
                  className="rp-sf"
                  viewBox="0 0 100 100"
                  aria-hidden="true"
                >
                  <use href="#snow" />
                </svg>
                <small>{step.num}</small>
                <h3>{step.title}</h3>
                <p>{step.desc}</p>
              </article>
            ))}
          </div>
        </section>

        {/* MEET THE TEAM (#team) — Collectible Winter Trading Cards + Snowflake Reveal */}
        <section id="team" className="rp-section">
          <h2 className="rp-heading-gsap">Meet the team</h2>
          <p className="rp-sub rp-heading-gsap">
            Students from SMVITM building the print shop booking system we
            wanted to use.
          </p>

          <div className="rp-team">
            {TEAM.map((member, idx) => (
              <TeamSnowflakeCard key={member.name} member={member} index={idx} />
            ))}
          </div>
        </section>

        {/* FAQ (#faq) — React Bits <AnimatedList animation="slide" /> */}
        <section id="faq" className="rp-section">
          <h2 className="rp-heading-gsap">Questions, answered.</h2>

          <div className="rp-faq-list-wrap">
            <SnowAccumulationBar
              id="faq-snow-ledge"
              height={152}
              bleedTop={260}
              maxDrift={24}
              initialFill={0}
              flakeCount={26}
              initialSnowballs={0}
              showHint={true}
            />
            <AnimatedList
              items={FAQS}
              animation="slide"
              theme="light"
              accentColor="#d4161b"
              width="860px"
              maxHeight="none"
              radius={18}
              gap={12}
              stagger={0.07}
              initialSelectedIndex={0}
              showGradients={false}
              displayScrollbar={false}
              frame={true}
              itemClassName="rp-faq-animated-item"
              onItemSelect={(_, idx) => setOpenFaq((prev) => (prev === idx ? null : idx))}
              renderItem={(faq, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <div className={`rp-faq-row-inner ${isOpen ? 'open' : ''}`}>
                    <div
                      className="rp-faq-btn"
                      role="button"
                      aria-expanded={isOpen}
                    >
                      <span>{faq.question}</span>
                      <span className="rp-q-plus" aria-hidden="true">
                        +
                      </span>
                    </div>
                    <div className="rp-a">
                      <div>
                        <p>{faq.answer}</p>
                      </div>
                    </div>
                  </div>
                );
              }}
            />
          </div>
        </section>

        {/* BOTTOM SECTION (#go) — Skip the queue + 2D Printer with Floating Documents */}
        <section id="go" className="rp-section rp-cta">
          <svg className="rp-sf" viewBox="0 0 100 100" aria-hidden="true">
            <use href="#snow" />
          </svg>
          <h2 className="rp-heading-gsap">Save time and effort.</h2>
          <p className="rp-sub rp-heading-gsap">
            Log in, upload, pay, and walk in only when your prints are ready.
          </p>

          <FloatingPrinterShowcase />
        </section>
      </main>

      {/* FOOTER */}
      <div id="footer" className="rp-footer-wrap">
        <footer className="rp-footer">
          <SnowAccumulationBar
            id="footer-snow-ledge"
            height={146}
            bleedTop={220}
            maxDrift={22}
            initialFill={0}
            flakeCount={32}
            initialSnowballs={0}
            showHint={false}
          />
          <span>Printango · Made for SMVITM, Bantakal</span>
          <button
            type="button"
            className="rp-footer-link"
            onClick={onReplayIntro}
          >
            Replay intro
          </button>
        </footer>

        <div className="hp-footer-water" aria-hidden="true">
          <svg
            className="rp-wave-svg rp-wave-svg--back"
            viewBox="0 0 1200 120"
            preserveAspectRatio="none"
          >
            <path
              d="M0,26 C180,58 340,6 520,28 C700,52 880,8 1060,30 C1130,38 1170,32 1200,26 L1200,120 L0,120 Z"
              fill="rgba(56, 189, 248, 0.44)"
            />
            <path
              d="M0,44 C170,72 350,24 540,48 C720,72 900,26 1080,50 C1140,58 1175,52 1200,44 L1200,120 L0,120 Z"
              fill="rgba(14, 116, 168, 0.72)"
            />
          </svg>
          <svg
            className="rp-wave-svg rp-wave-svg--front"
            viewBox="0 0 1200 120"
            preserveAspectRatio="none"
          >
            <path
              d="M0,62 C190,88 360,38 560,64 C740,88 920,42 1100,66 C1150,72 1180,68 1200,62 L1200,120 L0,120 Z"
              fill="rgba(15, 41, 66, 0.92)"
            />
          </svg>
        </div>
      </div>
    </div>
  );
};

export default HomePage;
