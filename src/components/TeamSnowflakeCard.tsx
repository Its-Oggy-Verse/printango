import React, { useEffect, useRef, useState } from 'react';

export interface TeamCardMember {
  code: string;
  initials: string;
  name: string;
  role: string;
  bio: string;
  photo: string;
  photoPos: string;
}

interface TeamSnowflakeCardProps {
  member: TeamCardMember;
  index?: number;
}

interface FlakeParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  rot: number;
  vRot: number;
  life: number;
  maxLife: number;
}

function drawMiniSnowflake(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  rot: number,
  alpha: number
) {
  if (alpha <= 0.01 || r < 1.5) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.globalAlpha = alpha;
  ctx.lineCap = 'round';

  for (let i = 0; i < 6; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 3);

    ctx.strokeStyle = 'rgba(24, 82, 136, 0.78)';
    ctx.lineWidth = Math.max(1.2, r * 0.14);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -r);
    ctx.stroke();

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(0.8, r * 0.08);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -r * 0.94);
    ctx.stroke();

    const by = -r * 0.58;
    const bl = r * 0.34;
    ctx.strokeStyle = 'rgba(224, 244, 255, 0.95)';
    ctx.lineWidth = Math.max(0.8, r * 0.09);
    ctx.beginPath();
    ctx.moveTo(-bl * 0.75, by - bl * 0.55);
    ctx.lineTo(0, by);
    ctx.lineTo(bl * 0.75, by - bl * 0.55);
    ctx.stroke();

    ctx.restore();
  }

  ctx.beginPath();
  ctx.arc(0, 0, Math.max(1.2, r * 0.16), 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();

  ctx.restore();
}

export const TeamSnowflakeCard: React.FC<TeamSnowflakeCardProps> = ({
  member,
  index = 0,
}) => {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const cardRef = useRef<HTMLElement | null>(null);
  const rotorRef = useRef<HTMLDivElement | null>(null);
  const shadowRef = useRef<HTMLSpanElement | null>(null);
  const strapPathRef = useRef<SVGPathElement | null>(null);
  const strapStripeRef = useRef<SVGPathElement | null>(null);
  const artRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const particlesRef = useRef<FlakeParticle[]>([]);
  const [hovered, setHovered] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [flipped, setFlipped] = useState(false);
  const flippedRef = useRef(false);
  flippedRef.current = flipped;

  useEffect(() => {
    const wrap = wrapRef.current;
    const card = cardRef.current;
    const rotor = rotorRef.current;
    const art = artRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !card || !rotor || !art || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const isTouchMobile =
      typeof window !== 'undefined' &&
      (window.matchMedia?.('(pointer: coarse)').matches || window.innerWidth <= 768);

    // On mobile/touch devices, skip continuous 60fps spring & canvas RAF loops for silky scrolling.
    // Cards still flip smoothly via pure CSS transform on tap!
    if (isTouchMobile) {
      const onTap = () => setFlipped((prev) => !prev);
      card.addEventListener('click', onTap);
      return () => card.removeEventListener('click', onTap);
    }

    const resize = () => {
      const cw = Math.max(1, art.clientWidth);
      const ch = Math.max(1, art.clientHeight);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(cw * dpr);
      canvas.height = Math.floor(ch * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const ro = new ResizeObserver(resize);
    ro.observe(art);

    // Lanyard physics state:
    // tx, ty = card translation offset from hanging rest point
    // rz = pendulum swing angle around top clip
    // rx, ry = 3D tilt + flip spin (turn)
    const phys = {
      tx: reducedMotion ? 0 : (index % 2 === 0 ? -1 : 1) * 58,
      ty: reducedMotion ? 0 : -24,
      vx: 0,
      vy: 0,
      rz: reducedMotion ? 0 : (index % 2 === 0 ? 1 : -1) * 14,
      vrz: 0,
      rx: 0,
      vrx: 0,
      ry: 0,
      vry: 0,
      turn: 0,
      vTurn: 0,
      scale: 1,
      vScale: 0,
      clock: index * 1.7 + 0.4,
    };

    const ptr = {
      x: 0,
      y: 0,
      nx: 0.5,
      ny: 0.5,
      insideCard: false,
      insideArt: false,
      lastSpawnX: -999,
      lastSpawnY: -999,
      grabbed: false,
      pointerId: -1,
      startClientX: 0,
      startClientY: 0,
      startTx: 0,
      startTy: 0,
      moved: false,
      downTime: 0,
      targetTx: 0,
      targetTy: 0,
    };

    let visible = true;
    let rafId = 0;
    let lastNow = performance.now();

    const spring = (
      val: number,
      vel: number,
      target: number,
      stiffness: number,
      damping: number,
      dt: number
    ): [number, number] => {
      const nextVel = vel + ((target - val) * stiffness - vel * damping) * dt;
      return [val + nextVel * dt, nextVel];
    };

    const updateStrapSvg = (tx: number, ty: number, rzDeg: number) => {
      const strap = strapPathRef.current;
      const stripe = strapStripeRef.current;
      if (!strap || !stripe) return;

      // SVG viewBox is 0 0 200 120; top anchor is (100, 0), rest clip is (100, 96)
      const endX = 100 + tx * 0.72;
      const endY = Math.max(22, 96 + ty * 0.72);
      const midX = 100 + tx * 0.3 + Math.sin((rzDeg * Math.PI) / 180) * 10;
      const midY = endY * 0.52;

      const d = `M 100 -4 Q ${midX.toFixed(1)} ${midY.toFixed(1)} ${endX.toFixed(1)} ${endY.toFixed(1)}`;
      strap.setAttribute('d', d);
      stripe.setAttribute('d', d);
    };

    const spawnBurst = (x: number, y: number, count: number) => {
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const speed = 16 + Math.random() * 42;
        particlesRef.current.push({
          x: x + (Math.random() - 0.5) * 14,
          y: y + (Math.random() - 0.5) * 14,
          vx: Math.cos(ang) * speed,
          vy: Math.sin(ang) * speed - 12,
          r: 5.5 + Math.random() * 8.5,
          rot: Math.random() * Math.PI * 2,
          vRot: (Math.random() - 0.5) * 2.4,
          life: 0,
          maxLife: 0.72 + Math.random() * 0.55,
        });
      }
      if (particlesRef.current.length > 44) {
        particlesRef.current.splice(0, particlesRef.current.length - 44);
      }
    };

    const tick = (now: number) => {
      rafId = 0;
      if (!visible || document.hidden) return;
      const dt = Math.min(0.04, Math.max(0.004, (now - lastNow) / 1000));
      lastNow = now;
      phys.clock += dt;

      // Gentle breeze sway when not grabbed
      const breezeX = reducedMotion
        ? 0
        : (Math.sin(phys.clock * 1.05) * 4.5 + Math.sin(phys.clock * 2.1 + index) * 1.8);
      const breezeRot = reducedMotion
        ? 0
        : Math.sin(phys.clock * 0.95 + 0.6) * 2.2;

      if (ptr.grabbed) {
        // Elastic follow toward cursor drag target
        [phys.tx, phys.vx] = spring(phys.tx, phys.vx, ptr.targetTx, 340, 26, dt);
        [phys.ty, phys.vy] = spring(phys.ty, phys.vy, ptr.targetTy, 340, 26, dt);
        const dragSwing = Math.max(-28, Math.min(28, -phys.tx * 0.16 + phys.vx * 0.018));
        [phys.rz, phys.vrz] = spring(phys.rz, phys.vrz, dragSwing, 160, 16, dt);
      } else {
        // Elastic lanyard snap-back + pendulum swing damping
        [phys.tx, phys.vx] = spring(phys.tx, phys.vx, breezeX, 115, 9.5, dt);
        [phys.ty, phys.vy] = spring(phys.ty, phys.vy, 0, 155, 11.5, dt);
        const swingTarget = breezeRot - phys.vx * 0.025;
        [phys.rz, phys.vrz] = spring(phys.rz, phys.vrz, swingTarget, 85, 7.2, dt);
      }

      // 3D tilt + flip spin
      const targetRx =
        ptr.insideCard && !reducedMotion && !ptr.grabbed ? (0.5 - ptr.ny) * 18 : 0;
      const targetRy =
        ptr.insideCard && !reducedMotion && !ptr.grabbed ? (ptr.nx - 0.5) * 18 : 0;
      const targetScale = ptr.grabbed ? 1.04 : ptr.insideCard && !reducedMotion ? 1.03 : 1;
      const targetTurn = flippedRef.current ? 180 : 0;

      [phys.rx, phys.vrx] = spring(phys.rx, phys.vrx, targetRx, 170, 18, dt);
      [phys.ry, phys.vry] = spring(phys.ry, phys.vry, targetRy, 170, 18, dt);
      [phys.turn, phys.vTurn] = spring(phys.turn, phys.vTurn, targetTurn, 140, 16, dt);
      [phys.scale, phys.vScale] = spring(phys.scale, phys.vScale, targetScale, 250, 24, dt);

      rotor.style.transform = `translate3d(${phys.tx.toFixed(2)}px, ${phys.ty.toFixed(2)}px, 0) rotateZ(${phys.rz.toFixed(2)}deg) perspective(1100px) scale(${phys.scale.toFixed(4)}) rotateX(${phys.rx.toFixed(2)}deg) rotateY(${(phys.ry + phys.turn).toFixed(2)}deg)`;

      if (shadowRef.current) {
        shadowRef.current.style.transform = `translate(${(phys.tx - phys.ry * 0.6).toFixed(1)}px, ${(phys.ty + phys.rx * 0.6 + 8).toFixed(1)}px) rotate(${(phys.rz * 0.5).toFixed(1)}deg) scale(${(0.92 + (phys.scale - 1) * 1.5).toFixed(3)})`;
      }

      updateStrapSvg(phys.tx, phys.ty, phys.rz);

      // Always clear the full backing store so 3D tilt/swing can never leave smeared trails
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const particles = particlesRef.current;
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life += dt;
        if (p.life >= p.maxLife) {
          particles.splice(i, 1);
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 18 * dt;
        p.rot += p.vRot * dt;

        const prog = p.life / p.maxLife;
        const pop = Math.min(1, prog * 5);
        const fade = prog > 0.55 ? 1 - (prog - 0.55) / 0.45 : 1;
        drawMiniSnowflake(ctx, p.x, p.y, p.r * pop, p.rot, fade * 0.94);
      }

      if (ptr.insideArt && !flippedRef.current) {
        drawMiniSnowflake(ctx, ptr.x, ptr.y, 13, now * 0.001, 0.78);
      }

      rafId = requestAnimationFrame(tick);
    };

    const wake = () => {
      if (!rafId && visible && !document.hidden) {
        lastNow = performance.now();
        rafId = requestAnimationFrame(tick);
      }
    };

    const updateArtCursor = (e: PointerEvent, isEnter: boolean) => {
      const cRect = card.getBoundingClientRect();
      ptr.nx = Math.max(0, Math.min(1, (e.clientX - cRect.left) / Math.max(1, cRect.width)));
      ptr.ny = Math.max(0, Math.min(1, (e.clientY - cRect.top) / Math.max(1, cRect.height)));
      ptr.insideCard = true;

      const aRect = art.getBoundingClientRect();
      const ax = e.clientX - aRect.left;
      const ay = e.clientY - aRect.top;
      const clampedX = Math.max(0, Math.min(aRect.width, ax));
      const clampedY = Math.max(0, Math.min(aRect.height, ay));

      art.style.setProperty('--mx', `${clampedX.toFixed(1)}px`);
      art.style.setProperty('--my', `${clampedY.toFixed(1)}px`);
      card.style.setProperty('--gx', `${(ptr.nx * 100).toFixed(1)}%`);
      card.style.setProperty('--gy', `${(ptr.ny * 100).toFixed(1)}%`);

      const inArt = ax >= 0 && ay >= 0 && ax <= aRect.width && ay <= aRect.height;
      ptr.x = clampedX;
      ptr.y = clampedY;
      ptr.insideArt = inArt;

      if (isEnter) {
        setHovered(true);
        ptr.lastSpawnX = clampedX;
        ptr.lastSpawnY = clampedY;
        if (!flippedRef.current) spawnBurst(clampedX, clampedY, 7);
      } else if (!ptr.grabbed && !flippedRef.current) {
        const dist = Math.hypot(clampedX - ptr.lastSpawnX, clampedY - ptr.lastSpawnY);
        if (dist > 18) {
          ptr.lastSpawnX = clampedX;
          ptr.lastSpawnY = clampedY;
          spawnBurst(clampedX, clampedY, 2);
        }
      }
      wake();
    };

    const onPointerEnter = (e: PointerEvent) => updateArtCursor(e, true);

    const onPointerDown = (e: PointerEvent) => {
      if (e.button > 0) return;
      ptr.grabbed = true;
      ptr.pointerId = e.pointerId;
      ptr.startClientX = e.clientX;
      ptr.startClientY = e.clientY;
      ptr.startTx = phys.tx;
      ptr.startTy = phys.ty;
      ptr.targetTx = phys.tx;
      ptr.targetTy = phys.ty;
      ptr.moved = false;
      ptr.downTime = performance.now();
      card.setPointerCapture?.(e.pointerId);
      setDragging(true);
      wake();
    };

    const onPointerMove = (e: PointerEvent) => {
      if (ptr.grabbed) {
        const dx = e.clientX - ptr.startClientX;
        const dy = e.clientY - ptr.startClientY;
        if (Math.hypot(dx, dy) > 6) ptr.moved = true;
        // Clamp elastic lanyard stretch range
        ptr.targetTx = Math.max(-130, Math.min(130, ptr.startTx + dx * 0.85));
        ptr.targetTy = Math.max(-55, Math.min(115, ptr.startTy + dy * 0.78));
        wake();
        return;
      }
      updateArtCursor(e, false);
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!ptr.grabbed) return;
      ptr.grabbed = false;
      setDragging(false);
      if (card.hasPointerCapture?.(e.pointerId)) {
        card.releasePointerCapture(e.pointerId);
      }
      // Quick click (without dragging) flips the hanging lanyard badge!
      if (!ptr.moved && performance.now() - ptr.downTime < 380) {
        setFlipped((v) => !v);
      }
      wake();
    };

    const onPointerLeave = () => {
      if (!ptr.grabbed) {
        ptr.insideCard = false;
        ptr.insideArt = false;
        setHovered(false);
      }
    };

    const io = new IntersectionObserver((entries) => {
      const nowVis = entries.some((entry) => entry.isIntersecting);
      if (nowVis && !visible) {
        // Gentle lanyard drop-swing impulse when scrolling back into view
        if (!reducedMotion) {
          phys.vx += (index % 2 === 0 ? 1 : -1) * 140;
        }
      }
      visible = nowVis;
      if (visible) wake();
    });
    io.observe(wrap);

    card.addEventListener('pointerenter', onPointerEnter);
    card.addEventListener('pointerdown', onPointerDown);
    card.addEventListener('pointermove', onPointerMove, { passive: true });
    card.addEventListener('pointerup', onPointerUp);
    card.addEventListener('pointercancel', onPointerUp);
    card.addEventListener('pointerleave', onPointerLeave);

    wake();

    return () => {
      ro.disconnect();
      io.disconnect();
      if (rafId) cancelAnimationFrame(rafId);
      card.removeEventListener('pointerenter', onPointerEnter);
      card.removeEventListener('pointerdown', onPointerDown);
      card.removeEventListener('pointermove', onPointerMove);
      card.removeEventListener('pointerup', onPointerUp);
      card.removeEventListener('pointercancel', onPointerUp);
      card.removeEventListener('pointerleave', onPointerLeave);
    };
  }, [index]);

  return (
    <div ref={wrapRef} className="rp-lanyard-slot rp-holo-member">
      {/* Frosty Winter Satin Ribbon Lanyard Strap (matches snowy background) */}
      <svg
        className="rp-lanyard-strap-svg"
        viewBox="0 0 200 120"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={`frostRibbon-${index}`} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#9cc3e0" stopOpacity="0.92" />
            <stop offset="30%" stopColor="#e5f3fd" stopOpacity="0.96" />
            <stop offset="68%" stopColor="#bddaf0" stopOpacity="0.95" />
            <stop offset="100%" stopColor="#89b5d6" stopOpacity="0.92" />
          </linearGradient>
        </defs>
        {/* Soft glacier-ice satin ribbon */}
        <path
          ref={strapPathRef}
          className="rp-lanyard-strap-body"
          stroke={`url(#frostRibbon-${index})`}
          d="M 100 -4 Q 100 50 100 96"
        />
        {/* Crisp luminous frost sheen highlight along center */}
        <path
          ref={strapStripeRef}
          className="rp-lanyard-strap-stripe"
          d="M 100 -4 Q 100 50 100 96"
        />
      </svg>

      <article
        ref={cardRef}
        className={`rp-tc-card ${hovered ? 'is-hovered' : ''} ${dragging ? 'is-dragging' : ''} ${flipped ? 'is-flipped' : ''}`}
        title="Drag to swing · Click to flip"
      >
        <span ref={shadowRef} className="rp-tc-shadow" aria-hidden="true" />
        <div ref={rotorRef} className="rp-tc-rotor">
          {/* Metallic Silver Lanyard Clamp + Ring hooked into top slot */}
          <div className="rp-lanyard-hardware" aria-hidden="true">
            <span className="rp-lanyard-clamp" />
            <span className="rp-lanyard-ring" />
          </div>

          {/* FRONT FACE — Collectible Winter Trading Card + Snowflake Reveal */}
          <div className="rp-tc-face rp-tc-face--front">
            <div className="rp-tc-frame">
              {/* Punched lanyard slot at top center */}
              <span className="rp-tc-punch-slot" aria-hidden="true" />

              <div className="rp-tc-surface">
                <div className="rp-tc-glare" aria-hidden="true" />

                <div className="rp-tc-header">
                  <div className="rp-tc-name-wrap">
                    <span className="rp-tc-badge">SMVITM</span>
                    <h3 className="rp-tc-name">{member.name}</h3>
                  </div>
                  <div className="rp-tc-stat" aria-hidden="true">
                    <span className="rp-tc-stat-label">NO</span>
                    <span className="rp-tc-stat-num">{member.code}</span>
                    <span className="rp-tc-stat-icon">❄</span>
                  </div>
                </div>

                <div ref={artRef} className="rp-tc-art">
                  <span className="rp-tc-initials" aria-hidden="true">
                    {member.initials}
                  </span>
                  <img
                    src={member.photo}
                    alt={member.name}
                    className="rp-tc-img-base"
                    style={{ objectPosition: member.photoPos }}
                    loading="lazy"
                    draggable={false}
                  />
                  <img
                    src={member.photo}
                    alt=""
                    aria-hidden="true"
                    className="rp-tc-img-reveal"
                    style={{ objectPosition: member.photoPos }}
                    loading="lazy"
                    draggable={false}
                  />
                  <div className="rp-tc-frost-ring" aria-hidden="true" />
                  <canvas ref={canvasRef} className="rp-tc-snow-canvas" aria-hidden="true" />
                </div>

                <div className="rp-tc-strip">
                  NO. {member.code} · PRINTANGO SMVITM · BANTAKAL
                </div>

                <div className="rp-tc-role-box">
                  <div className="rp-tc-role-row">
                    <span className="rp-tc-role-orb" aria-hidden="true">
                      ❄
                    </span>
                    <div className="rp-tc-role-title">{member.role}</div>
                  </div>
                  <p className="rp-tc-bio">{member.bio}</p>
                </div>

                <div className="rp-tc-footer">
                  <span>Drag · Click to flip</span>
                  <span>❄ Winter Ed.</span>
                </div>
              </div>
            </div>
          </div>

          {/* BACK FACE — Printango SMVITM Official Lanyard Pass */}
          <div className="rp-tc-face rp-tc-face--back">
            <div className="rp-tc-frame rp-tc-frame--back">
              <span className="rp-tc-punch-slot" aria-hidden="true" />
              <div className="rp-tc-back-surface">
                <div className="rp-tc-back-brand">
                  <b>Prin</b>
                  <i>tango</i>
                </div>
                <div className="rp-tc-back-emblem" aria-hidden="true">
                  ❄
                </div>
                <div className="rp-tc-back-code">CREW PASS · #{member.code}</div>
                <div className="rp-tc-back-name">{member.name}</div>
                <div className="rp-tc-back-role">{member.role}</div>
                <div className="rp-tc-back-foot">
                  PRINTANGO SMVITM · BANTAKAL
                </div>
              </div>
            </div>
          </div>
        </div>
      </article>
    </div>
  );
};

export default TeamSnowflakeCard;
