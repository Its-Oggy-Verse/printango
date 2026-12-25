import React, { useEffect, useRef } from 'react';

export interface SnowAccumulationBarProps {
  /** Playground vertical height above the surface ledge (px) */
  height?: number;
  /** Extra vertical canvas space above the ledge so high snowballs/snowmen NEVER clip (px) */
  bleedTop?: number;
  /** Extra vertical drop space below the ledge so snowballs visibly fall off the sides (px) */
  dropBelow?: number;
  /** Extra horizontal space outside the left/right edges of the ledge (px) */
  bleedX?: number;
  /** Maximum height of the accumulated snowdrift (px) */
  maxDrift?: number;
  /** Initial snow level (0..1 of maxDrift) so visitors see scoopable snow immediately */
  initialFill?: number;
  /** Number of ambient falling flakes landing on this surface */
  flakeCount?: number;
  /** Number of ready-to-drag snowballs visible on load */
  initialSnowballs?: number;
  /** Optional className for positioning */
  className?: string;
  /** Accessibility / data attribute identifier */
  id?: string;
  /** Subtle helper text shown briefly on the right when idle */
  showHint?: boolean;
}

interface Snowball {
  x: number; // relative to ledge left edge (0..ledgeW); can go negative or > ledgeW!
  y: number; // relative to canvas top (ledgeY is at `height - 6`)
  r: number;
  vx: number;
  vy: number;
  /** True once it tumbled past the bottom of the drop zone */
  dead?: boolean;
}

interface Flake {
  x: number;
  y: number;
  r: number;
  vy: number;
  vx: number;
  phase: number;
}

interface Chunk {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  life: number;
  /** Solid chunks deposit fresh snow when they land on the ledge */
  solid: boolean;
}

const BINS = 96;
const GRAVITY = 0.36;
const MIN_BALL_R = 10;
const MAX_BALL_R = 23;
const SHATTER_SPEED = 4.2;

/**
 * Interactive Claude-style accumulating snow ledge with full ditto physics:
 * - Falling snowflakes pile into a smooth snowdrift along the ledge edge.
 * - Press & drag on the snowdrift to scoop/roll a snowball; snow visibly
 *   carves out / vanishes underneath and slowly refills over time.
 * - Drag & toss snowballs freely anywhere — push them past the left/right
 *   edge and they roll off and fall down off the side!
 * - Gently stack 2-3 snowballs vertically to build a cute Printango snowman.
 * - Throw one snowball fast into another (or a snowman) to SHATTER them into
 *   a burst of flying snow chunks & powder that settle into a bigger snow pile.
 * - Uses pointer-events: none + window hit-testing so clicks on FAQ rows
 *   and footer links are never blocked.
 */
export const SnowAccumulationBar: React.FC<SnowAccumulationBarProps> = ({
  height = 152,
  bleedTop = 260,
  dropBelow = 240,
  bleedX = 150,
  maxDrift = 24,
  initialFill = 0,
  flakeCount = 26,
  initialSnowballs = 0,
  className = '',
  id,
  showHint = true,
}) => {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [enabled, setEnabled] = React.useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const isTouch =
      window.matchMedia?.('(pointer: coarse)').matches || 'ontouchstart' in window;
    return !isTouch && window.innerWidth > 768;
  });

  useEffect(() => {
    const check = () => {
      const isTouch =
        window.matchMedia?.('(pointer: coarse)').matches || 'ontouchstart' in window;
      setEnabled(!isTouch && window.innerWidth > 768);
    };
    window.addEventListener('resize', check, { passive: true });
    return () => window.removeEventListener('resize', check);
  }, []);

  useEffect(() => {
    if (!enabled) return;
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const isTouchDevice =
      typeof window !== 'undefined' &&
      (window.matchMedia?.('(pointer: coarse)').matches || 'ontouchstart' in window);
    const dpr = isTouchDevice ? 1 : Math.min(window.devicePixelRatio || 1, 2);
    let ledgeW = Math.max(200, wrap.clientWidth);
    const totalH = bleedTop + height + dropBelow;
    const ledgeY = height - 6;

    // Heightmap bins covering 0..ledgeW (0 = bare scooped spot, maxDrift = full fluffy pile)
    const drift = new Float32Array(BINS);
    const targetBaseline = (i: number) => {
      const t = i / (BINS - 1);
      const edgeFade = Math.sin(t * Math.PI);
      const mound = 0.8 + 0.2 * Math.sin(t * Math.PI * 3.1) + 0.08 * Math.cos(t * Math.PI * 7.3);
      return Math.max(0.22, Math.pow(edgeFade, 0.35)) * maxDrift * mound;
    };

    const seedDrift = () => {
      for (let i = 0; i < BINS; i++) {
        drift[i] = targetBaseline(i) * initialFill;
      }
    };

    let flakes: Flake[] = [];
    const initFlakes = () => {
      const mobileCap = isTouchDevice ? Math.min(flakeCount, 12) : flakeCount;
      flakes = Array.from({ length: reducedMotion ? 6 : mobileCap }, () => ({
        x: Math.random() * ledgeW,
        y: Math.random() * height,
        r: 1.4 + Math.random() * 2.4,
        vy: 0.44 + Math.random() * 0.8,
        vx: (Math.random() - 0.5) * 0.35,
        phase: Math.random() * Math.PI * 2,
      }));
    };

    const balls: Snowball[] = [];
    const chunks: Chunk[] = [];

    const seedSnowballs = () => {
      balls.length = 0;
      if (initialSnowballs <= 0) return;
      const positions =
        initialSnowballs === 1
          ? [0.76]
          : initialSnowballs === 2
            ? [0.22, 0.78]
            : Array.from({ length: initialSnowballs }, (_, i) => (i + 1) / (initialSnowballs + 1));
      positions.forEach((frac, idx) => {
        const r = idx % 2 === 0 ? 17 : 14;
        const x = ledgeW * frac;
        balls.push({
          x,
          y: ledgeY - driftHeightAt(x) * 0.35 - r,
          r,
          vx: 0,
          vy: 0,
        });
      });
    };

    let activeBall: Snowball | null = null;
    let isRollingFromSnow = false;
    let dragOffX = 0;
    let dragOffY = 0;
    let lastPX = 0;
    let lastPY = 0;
    let vxDrag = 0;
    let vyDrag = 0;
    let hoverCursor = false;
    let interacted = false;
    let pointerX = ledgeW * 0.5;
    let pointerY = ledgeY - 80;
    // Smooth cursor-tracking state for snowman head look direction
    let headLookX = 0.25;
    let headLookY = 0;

    const resize = () => {
      ledgeW = Math.max(200, wrap.clientWidth);
      const totalW = ledgeW + bleedX * 2;
      canvas.width = Math.round(totalW * dpr);
      canvas.height = Math.round(totalH * dpr);
      canvas.style.width = `${totalW}px`;
      canvas.style.height = `${totalH}px`;
      ctx.setTransform(dpr, 0, 0, dpr, bleedX * dpr, bleedTop * dpr);
    };

    const binIndexAt = (x: number) =>
      Math.min(BINS - 1, Math.max(0, Math.floor((x / ledgeW) * BINS)));

    const driftHeightAt = (x: number) => {
      if (x < 0 || x > ledgeW) return 0;
      return drift[binIndexAt(x)];
    };

    /** Adds snow at `x`; `allowOverflow` lets shattered snow build slightly taller mounds! */
    const addSnowAt = (x: number, amount: number, allowOverflow = false) => {
      if (x < 0 || x > ledgeW) return;
      const idx = binIndexAt(x);
      const cap = allowOverflow ? targetBaseline(idx) * 1.65 : targetBaseline(idx);
      drift[idx] = Math.min(cap, drift[idx] + amount);
      if (idx > 0) {
        const capL = allowOverflow ? targetBaseline(idx - 1) * 1.55 : targetBaseline(idx - 1);
        drift[idx - 1] = Math.min(capL, drift[idx - 1] + amount * 0.55);
      }
      if (idx < BINS - 1) {
        const capR = allowOverflow ? targetBaseline(idx + 1) * 1.55 : targetBaseline(idx + 1);
        drift[idx + 1] = Math.min(capR, drift[idx + 1] + amount * 0.55);
      }
    };

    /** Carves snow out of the surface drift and returns collected volume. */
    const scoopSnowAt = (x: number, radiusPx: number): number => {
      if (x < -12 || x > ledgeW + 12) return 0;
      const span = Math.max(2, Math.ceil((radiusPx / ledgeW) * BINS));
      const center = binIndexAt(Math.max(0, Math.min(ledgeW, x)));
      let collected = 0;
      for (let i = Math.max(0, center - span); i <= Math.min(BINS - 1, center + span); i++) {
        const distNorm = Math.abs(i - center) / (span + 0.5);
        const factor = Math.max(0, Math.cos(distNorm * Math.PI * 0.5));
        const take = drift[i] * 0.9 * factor;
        if (take > 0.05) {
          drift[i] = Math.max(0, drift[i] - take);
          collected += take;
        }
      }
      return collected;
    };

    const spawnPuffs = (x: number, y: number, count: number) => {
      for (let i = 0; i < count; i++) {
        chunks.push({
          x: x + (Math.random() - 0.5) * 14,
          y: y + (Math.random() - 0.5) * 8,
          vx: (Math.random() - 0.5) * 2.6,
          vy: -1.1 - Math.random() * 2.0,
          r: 2 + Math.random() * 3.0,
          life: 1,
          solid: false,
        });
      }
    };

    /** Juicy shatter explosion when a snowball collides fast with another! */
    const shatterSnowball = (x: number, y: number, radius: number, impulseX = 0, impulseY = 0) => {
      const count = Math.round(14 + radius * 0.9);
      for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 1.8 + Math.random() * 5.2;
        const solid = i % 2 === 0;
        chunks.push({
          x: x + Math.cos(angle) * (radius * 0.35),
          y: y + Math.sin(angle) * (radius * 0.35),
          vx: Math.cos(angle) * speed + impulseX * 0.25,
          vy: Math.sin(angle) * speed - 2.2 + impulseY * 0.15,
          r: solid ? 2.6 + Math.random() * 4.4 : 4 + Math.random() * 6,
          life: solid ? 1.35 : 0.78,
          solid,
        });
      }
      // Immediate little snow splash mound right underneath the impact!
      if (x >= 0 && x <= ledgeW) {
        addSnowAt(x, Math.min(10, radius * 0.42), true);
      }
    };

    const hitSnowball = (x: number, y: number, pad = 10): Snowball | null => {
      for (let i = balls.length - 1; i >= 0; i--) {
        const b = balls[i];
        if (!b.dead && Math.hypot(x - b.x, y - b.y) <= b.r + pad) return b;
      }
      return null;
    };

    const hitSnowDrift = (x: number, y: number, pad = 12): boolean => {
      if (x < 0 || x > ledgeW) return false;
      const h = driftHeightAt(x);
      if (h < 3.0) return false;
      return y >= ledgeY - h - pad && y <= ledgeY + 10;
    };

    const startDragAt = (clientX: number, clientY: number, isTouch: boolean): boolean => {
      const touchPad = isTouch ? 24 : 10;
      const r = wrap.getBoundingClientRect();
      const x = clientX - r.left;
      const y = clientY - r.top;
      const inArena =
        clientX >= r.left - bleedX &&
        clientX <= r.right + bleedX &&
        clientY >= r.top - bleedTop &&
        clientY <= r.bottom + dropBelow;
      if (!inArena) return false;

      const ball = hitSnowball(x, y, touchPad);
      if (ball) {
        activeBall = ball;
        isRollingFromSnow = false;
        dragOffX = x - ball.x;
        dragOffY = y - ball.y;
        lastPX = x;
        lastPY = y;
        vxDrag = 0;
        vyDrag = 0;
        interacted = true;
        return true;
      }

      if (hitSnowDrift(x, y, touchPad)) {
        const scooped = scoopSnowAt(x, isTouch ? 34 : 28);
        if (scooped > 0.75) {
          const initialR = Math.min(16, Math.max(MIN_BALL_R, 8 + scooped * 0.16));
          const created: Snowball = {
            x,
            y: ledgeY - initialR - 2,
            r: initialR,
            vx: 0,
            vy: 0,
          };
          balls.push(created);
          if (balls.length > (isTouchDevice ? 14 : 20)) balls.shift();
          activeBall = created;
          isRollingFromSnow = true;
          dragOffX = 0;
          dragOffY = 0;
          lastPX = x;
          lastPY = y;
          vxDrag = 0;
          vyDrag = 0;
          interacted = true;
          spawnPuffs(x, ledgeY - 8, isTouchDevice ? 4 : 6);
          return true;
        }
      }
      return false;
    };

    const moveDragTo = (clientX: number, clientY: number) => {
      const r = wrap.getBoundingClientRect();
      const x = clientX - r.left;
      const y = clientY - r.top;
      const inArena =
        clientX >= r.left - bleedX &&
        clientX <= r.right + bleedX &&
        clientY >= r.top - bleedTop &&
        clientY <= r.bottom + dropBelow;
      pointerX = x;
      pointerY = y;

      if (activeBall) {
        vxDrag = (x - lastPX) * 0.72;
        vyDrag = (y - lastPY) * 0.72;
        const moveDist = Math.hypot(x - lastPX, y - lastPY);
        lastPX = x;
        lastPY = y;

        activeBall.x = Math.max(-bleedX + activeBall.r, Math.min(ledgeW + bleedX - activeBall.r, x - dragOffX));
        activeBall.y = Math.max(-bleedTop + activeBall.r + 4, Math.min(height + dropBelow - activeBall.r, y - dragOffY));
        activeBall.vx = 0;
        activeBall.vy = 0;

        const onLedgeX = activeBall.x >= 0 && activeBall.x <= ledgeW;
        if (
          onLedgeX &&
          activeBall.y + activeBall.r >= ledgeY - maxDrift - 8 &&
          activeBall.y <= ledgeY + 12 &&
          moveDist > 1.2
        ) {
          const taken = scoopSnowAt(activeBall.x, activeBall.r * 1.2);
          if (taken > 0.15 && activeBall.r < MAX_BALL_R) {
            activeBall.r = Math.min(MAX_BALL_R, activeBall.r + taken * 0.052);
            if (!isTouchDevice && (isRollingFromSnow || taken > 1.4)) {
              spawnPuffs(activeBall.x, ledgeY - 4, 1);
            }
          }
        }
        document.body.style.cursor = 'grabbing';
        return;
      }

      if (!isTouchDevice) {
        const over = inArena && (hitSnowball(x, y) !== null || hitSnowDrift(x, y));
        if (over !== hoverCursor) {
          hoverCursor = over;
          document.body.style.cursor = over ? 'grab' : '';
        }
      }
    };

    const endDrag = () => {
      if (activeBall) {
        activeBall.vx = Math.max(-18, Math.min(18, vxDrag));
        activeBall.vy = Math.max(-14, Math.min(16, vyDrag));
        activeBall = null;
        isRollingFromSnow = false;
        document.documentElement.style.touchAction = '';
        document.body.style.cursor = hoverCursor ? 'grab' : '';
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return; // Handled by dedicated touchstart so scroll cancellation works on mobile
      if (e.button !== 0) return;
      if (startDragAt(e.clientX, e.clientY, false)) {
        e.preventDefault();
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      moveDragTo(e.clientX, e.clientY);
    };

    const onPointerUp = () => endDrag();

    // Dedicated mobile touch handlers — preventDefault on touchstart stops page scroll immediately!
    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) {
        endDrag();
        return;
      }
      const t = e.touches[0];
      if (startDragAt(t.clientX, t.clientY, true)) {
        if (e.cancelable) e.preventDefault();
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      if (!activeBall || e.touches.length === 0) return;
      const t = e.touches[0];
      if (e.cancelable) e.preventDefault();
      moveDragTo(t.clientX, t.clientY);
    };

    const onTouchEnd = () => endDrag();

    /** Identifies snowman heads & bodies (any ball stacked directly on top of another ball). */
    const detectSnowmanParts = (): { heads: Set<number>; bodies: Set<number> } => {
      const hasBelow = new Set<number>();
      const hasAbove = new Set<number>();
      for (let i = 0; i < balls.length; i++) {
        for (let j = 0; j < balls.length; j++) {
          if (i === j) continue;
          const a = balls[i];
          const b = balls[j];
          if (a.dead || b.dead) continue;
          const dx = Math.abs(a.x - b.x);
          const dy = b.y - a.y;
          if (dx < Math.max(a.r, b.r) * 0.92 && dy > (a.r + b.r) * 0.52 && dy < (a.r + b.r) * 1.2) {
            hasBelow.add(i);
            hasAbove.add(j);
          }
        }
      }
      const heads = new Set<number>();
      for (const i of hasBelow) {
        if (!hasAbove.has(i)) heads.add(i);
      }
      return { heads, bodies: hasAbove };
    };

    const drawDrift = () => {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(0, ledgeY + 6);
      for (let i = 0; i < BINS; i++) {
        const px = (i / (BINS - 1)) * ledgeW;
        const py = ledgeY - drift[i];
        if (i === 0) {
          ctx.lineTo(px, py);
        } else {
          const prevX = ((i - 1) / (BINS - 1)) * ledgeW;
          const prevY = ledgeY - drift[i - 1];
          ctx.quadraticCurveTo(prevX, prevY, (prevX + px) * 0.5, (prevY + py) * 0.5);
        }
      }
      ctx.lineTo(ledgeW, ledgeY + 6);
      ctx.closePath();

      const grad = ctx.createLinearGradient(0, ledgeY - maxDrift * 1.4, 0, ledgeY + 6);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.75, '#f4f9ff');
      grad.addColorStop(1, '#dcebf8');
      ctx.fillStyle = grad;
      if (!isTouchDevice) {
        ctx.shadowColor = 'rgba(18, 35, 54, 0.14)';
        ctx.shadowBlur = 6;
        ctx.shadowOffsetY = 2;
      }
      ctx.fill();

      ctx.shadowColor = 'transparent';
      ctx.strokeStyle = 'rgba(125, 180, 224, 0.55)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.restore();
    };

    const drawSnowballs = () => {
      const { heads, bodies } = detectSnowmanParts();
      // Draw bodies first so the twig arms sit cleanly on the sides and head blends seamlessly on top
      const order = balls
        .map((b, i) => ({ b, i }))
        .sort((p, q) => (heads.has(p.i) ? 1 : 0) - (heads.has(q.i) ? 1 : 0));

      order.forEach(({ b, i }) => {
        if (b.dead) return;
        const isHead = heads.has(i);
        const isBody = bodies.has(i) && !isHead;
        ctx.save();

        // Subtle contact shadow only while resting/near the ledge
        if (b.x >= -6 && b.x <= ledgeW + 6 && b.y < ledgeY + 12) {
          ctx.fillStyle = 'rgba(18, 35, 54, 0.2)';
          ctx.beginPath();
          ctx.ellipse(b.x, b.y + b.r - 1, b.r * 0.88, b.r * 0.25, 0, 0, Math.PI * 2);
          ctx.fill();
        }

        // Dark charcoal forked twig arms on snowman body (matching the reference screenshot!)
        if (isBody) {
          const armCol = '#3b3f46';
          ctx.strokeStyle = armCol;
          ctx.lineWidth = Math.max(2.2, b.r * 0.14);
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';

          // Left twig arm + 2 tiny fingers
          const lx = b.x - b.r * 0.78;
          const ly = b.y - b.r * 0.22;
          const lxEnd = b.x - b.r * 1.48;
          const lyEnd = b.y - b.r * 0.62;
          ctx.beginPath();
          ctx.moveTo(lx, ly);
          ctx.lineTo(lxEnd, lyEnd);
          ctx.moveTo(lxEnd + 3, lyEnd + 2);
          ctx.lineTo(lxEnd - 3, lyEnd - 6);
          ctx.moveTo(lxEnd + 4, lyEnd + 1);
          ctx.lineTo(lxEnd + 4, lyEnd - 7);
          ctx.stroke();

          // Right twig arm + 2 tiny fingers
          const rx = b.x + b.r * 0.78;
          const ry = b.y - b.r * 0.22;
          const rxEnd = b.x + b.r * 1.48;
          const ryEnd = b.y - b.r * 0.62;
          ctx.beginPath();
          ctx.moveTo(rx, ry);
          ctx.lineTo(rxEnd, ryEnd);
          ctx.moveTo(rxEnd - 3, ryEnd + 2);
          ctx.lineTo(rxEnd + 3, ryEnd - 6);
          ctx.moveTo(rxEnd - 4, ryEnd + 1);
          ctx.lineTo(rxEnd - 4, ryEnd - 7);
          ctx.stroke();
        }

        // Head smoothly tilts/rotates to look toward the cursor (body stays still!)
        let lookDx = 0;
        let lookDy = 0;
        if (isHead) {
          const dx = pointerX - b.x;
          const dy = pointerY - b.y;
          const dist = Math.hypot(dx, dy) || 1;
          const maxPull = Math.min(1, dist / 140);
          const targetX = (dx / dist) * maxPull;
          const targetY = (dy / dist) * maxPull;
          headLookX += (targetX - headLookX) * 0.14;
          headLookY += (targetY - headLookY) * 0.14;
          lookDx = headLookX;
          lookDy = headLookY;

          ctx.translate(b.x, b.y);
          ctx.rotate(lookDx * 0.12);
          ctx.translate(-b.x, -b.y);
        }

        // Pure fluffy white snowball / snowman sphere
        const g = ctx.createRadialGradient(
          b.x - b.r * 0.28,
          b.y - b.r * 0.3,
          b.r * 0.12,
          b.x,
          b.y,
          b.r
        );
        g.addColorStop(0, '#ffffff');
        g.addColorStop(0.68, '#f3f8fe');
        g.addColorStop(1, '#c8ddf1');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = isHead || isBody ? 'rgba(18, 35, 54, 0.22)' : 'rgba(18, 35, 54, 0.42)';
        ctx.lineWidth = isHead || isBody ? 1.3 : 1.75;
        ctx.stroke();

        // Subtle highlight dot on standalone snowballs
        if (!isHead && !isBody) {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
          ctx.beginPath();
          ctx.ellipse(b.x - b.r * 0.3, b.y - b.r * 0.32, b.r * 0.26, b.r * 0.16, -0.5, 0, Math.PI * 2);
          ctx.fill();
        }

        // Minimalist reference snowman face — ONLY simple charcoal dot eyes + tapered orange carrot nose
        // Eyes & nose shift smoothly toward the cursor!
        if (isHead) {
          const faceX = b.x + lookDx * b.r * 0.36;
          const faceY = b.y + lookDy * b.r * 0.26;
          const eyeSpread = b.r * 0.32;
          const eyeR = Math.max(1.8, b.r * 0.14);

          // Two round dark charcoal eyes
          ctx.fillStyle = '#2d3138';
          ctx.beginPath();
          ctx.arc(faceX - eyeSpread, faceY - b.r * 0.12, eyeR, 0, Math.PI * 2);
          ctx.arc(faceX + eyeSpread, faceY - b.r * 0.12, eyeR, 0, Math.PI * 2);
          ctx.fill();

          // Cute tapered orange carrot nose pointing toward cursor side
          const noseDir = Math.abs(lookDx) < 0.08 ? 1 : Math.sign(lookDx);
          const noseLen = b.r * (0.48 + Math.abs(lookDx) * 0.44) * noseDir;
          const noseBaseY = faceY + b.r * 0.1;
          ctx.fillStyle = '#ec6a37';
          ctx.beginPath();
          ctx.moveTo(faceX, noseBaseY - b.r * 0.14);
          ctx.lineTo(faceX + noseLen, noseBaseY + lookDy * b.r * 0.12);
          ctx.lineTo(faceX, noseBaseY + b.r * 0.14);
          ctx.closePath();
          ctx.fill();
        }

        ctx.restore();
      });
    };

    const drawChunks = () => {
      for (let i = chunks.length - 1; i >= 0; i--) {
        const p = chunks[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vy += p.solid ? 0.28 : 0.06;
        p.vx *= 0.98;
        p.life -= p.solid ? 0.018 : 0.042;

        // Solid snow chunks land on the ledge and build up a fresh little snow pile!
        if (p.solid && p.x >= 0 && p.x <= ledgeW && p.y >= ledgeY - driftHeightAt(p.x) && p.vy > 0) {
          addSnowAt(p.x, p.r * 0.48, true);
          chunks.splice(i, 1);
          continue;
        }
        if (p.life <= 0 || p.y > totalH + 16) {
          chunks.splice(i, 1);
          continue;
        }

        ctx.fillStyle = p.solid
          ? `rgba(255, 255, 255, ${Math.min(1, p.life)})`
          : `rgba(232, 245, 255, ${Math.min(0.85, p.life * 0.9)})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * Math.max(0.3, Math.min(1, p.life)), 0, Math.PI * 2);
        ctx.fill();
      }
    };

    let raf = 0;
    let lastTime = performance.now();

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      // Slow, natural snow accumulation so the surface starts bare and gradually fills over ~45–60s
      const refillPerSec = reducedMotion ? 0.32 : 0.28;
      for (let i = 0; i < BINS; i++) {
        const cap = targetBaseline(i);
        if (drift[i] < cap) {
          drift[i] = Math.min(cap, drift[i] + refillPerSec * dt);
        }
        // Natural snow-pile settling (smooths tall shatter mounds softly over time)
        if (i > 0 && i < BINS - 1) {
          const avg = (drift[i - 1] + drift[i + 1]) * 0.5;
          drift[i] += (avg - drift[i]) * Math.min(0.14, dt * 0.9);
        }
      }

      // Falling snow particles
      for (const f of flakes) {
        f.phase += 0.02;
        f.x += f.vx + Math.sin(f.phase) * 0.32;
        f.y += f.vy;
        const surfY = ledgeY - driftHeightAt(f.x);
        if (f.y >= surfY) {
          addSnowAt(f.x, 0.2, false);
          f.y = -4;
          f.x = Math.random() * ledgeW;
        } else if (f.x < -8 || f.x > ledgeW + 8) {
          f.x = Math.random() * ledgeW;
          f.y = -4;
        }
      }

      // Snowball physics — NO side walls so they roll/fall right off the left/right edges!
      for (let i = 0; i < balls.length; i++) {
        const b = balls[i];
        if (b.dead || b === activeBall) continue;
        b.vy += GRAVITY;
        b.x += b.vx;
        b.y += b.vy;
        b.vx *= 0.968;

        // Only collide with the ledge if horizontally over it (within slight overhang)
        const overLedge = b.x >= -b.r * 0.25 && b.x <= ledgeW + b.r * 0.25;
        const surfY = ledgeY - driftHeightAt(b.x) * 0.32;
        if (overLedge && b.y + b.r >= surfY && b.y - b.r < surfY + 18 && b.vy >= 0) {
          // Slight downhill roll-off nudge when near the very edge!
          if (b.x < 10) b.vx -= 0.22;
          else if (b.x > ledgeW - 10) b.vx += 0.22;

          b.y = surfY - b.r;
          b.vy *= -0.22;
          b.vx *= 0.86;
        }

        // Clean up once fallen far below the bottom of the drop zone
        if (b.y - b.r > totalH + 24) {
          b.dead = true;
        }
      }

      // Snowball-to-snowball collisions:
      // - Fast impact (> SHATTER_SPEED) -> SHATTER & explode into snow chunks that pile up!
      // - Gentle impact -> soft stacking into a cute snowman!
      const toShatter = new Set<number>();
      for (let i = 0; i < balls.length; i++) {
        for (let j = i + 1; j < balls.length; j++) {
          const a = balls[i];
          const b = balls[j];
          if (a.dead || b.dead || a === activeBall || b === activeBall) continue;
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const dist = Math.hypot(dx, dy);
          const minD = (a.r + b.r) * 0.94;
          if (dist > 0.01 && dist < minD) {
            const relVx = a.vx - b.vx;
            const relVy = a.vy - b.vy;
            const relSpeed = Math.hypot(relVx, relVy);

            if (relSpeed > SHATTER_SPEED) {
              toShatter.add(i);
              toShatter.add(j);
              continue;
            }

            const overlap = minD - dist;
            if (Math.abs(dx) < Math.max(a.r, b.r) * 0.72) {
              if (a.y < b.y) {
                a.y -= overlap;
                a.vy = 0;
                a.vx *= 0.65;
                a.x += (b.x - a.x) * 0.06;
              } else {
                b.y -= overlap;
                b.vy = 0;
                b.vx *= 0.65;
                b.x += (a.x - b.x) * 0.06;
              }
            } else {
              const nx = dx / dist;
              const ny = dy / dist;
              a.x -= nx * overlap * 0.5;
              b.x += nx * overlap * 0.5;
              a.y -= ny * overlap * 0.25;
              b.y += ny * overlap * 0.25;
              // Gentle bump velocity transfer
              const avgVx = (a.vx + b.vx) * 0.5;
              a.vx = avgVx - nx * 0.35;
              b.vx = avgVx + nx * 0.35;
            }
          }
        }
      }

      if (toShatter.size > 0) {
        for (const idx of toShatter) {
          const b = balls[idx];
          if (!b.dead) {
            shatterSnowball(b.x, b.y, b.r, b.vx, b.vy);
            b.dead = true;
          }
        }
      }

      // Sweep dead balls
      for (let i = balls.length - 1; i >= 0; i--) {
        if (balls[i].dead) balls.splice(i, 1);
      }

      ctx.clearRect(-bleedX, -bleedTop, ledgeW + bleedX * 2, totalH);
      drawDrift();
      drawSnowballs();
      drawChunks();

      // Falling flakes
      ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
      for (const f of flakes) {
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Subtle helper hint until first interaction
      if (showHint && !interacted) {
        ctx.save();
        ctx.font = '500 10.5px "DM Mono", monospace';
        ctx.fillStyle = 'rgba(18, 35, 54, 0.5)';
        ctx.textAlign = 'right';
        ctx.fillText('drag snow · throw to smash · stack for ☃', ledgeW - 12, ledgeY - maxDrift - 8);
        ctx.restore();
      }

      raf = requestAnimationFrame(frame);
    };

    resize();
    seedDrift();
    seedSnowballs();
    initFlakes();

    const ro = new ResizeObserver(resize);
    ro.observe(wrap);

    window.addEventListener('pointerdown', onPointerDown, { passive: false });
    window.addEventListener('pointermove', onPointerMove, { passive: false });
    window.addEventListener('pointerup', onPointerUp, { passive: true });
    window.addEventListener('pointercancel', onPointerUp, { passive: true });
    window.addEventListener('touchstart', onTouchStart, { passive: false });
    window.addEventListener('touchmove', onTouchMove, { passive: false });
    window.addEventListener('touchend', onTouchEnd, { passive: true });
    window.addEventListener('touchcancel', onTouchEnd, { passive: true });
    window.addEventListener('blur', endDrag);

    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('touchcancel', onTouchEnd);
      window.removeEventListener('blur', endDrag);
      if (hoverCursor || activeBall) {
        document.documentElement.style.touchAction = '';
        document.body.style.cursor = '';
      }
    };
  }, [enabled, height, bleedTop, dropBelow, bleedX, maxDrift, initialFill, flakeCount, initialSnowballs, showHint]);

  if (!enabled) return null;

  return (
    <div
      ref={wrapRef}
      id={id}
      className={`snow-accum-wrap ${className}`.trim()}
      aria-hidden="true"
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: '100%',
        height: `${height}px`,
        pointerEvents: 'none',
        zIndex: 8,
        marginBottom: '-6px',
        overflow: 'visible',
      }}
    >
      <canvas
        ref={canvasRef}
        style={{
          position: 'absolute',
          left: `-${bleedX}px`,
          top: `-${bleedTop}px`,
          display: 'block',
          pointerEvents: 'none',
        }}
      />
    </div>
  );
};

export default SnowAccumulationBar;
