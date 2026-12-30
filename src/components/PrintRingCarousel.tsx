import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

export interface PrintProduct {
  name: string;
  line1: string;
  line2: string;
  body: string;
  label: string;
  ink: string;
  labelInk: string;
  tag: string;
  desc: string;
}

export const PRINT_PRODUCTS: PrintProduct[] = [
  {
    name: 'B&W Docs',
    line1: 'B&W Docs',
    line2: 'Notes / Records',
    body: '#4A3427',
    label: '#C9A27E',
    ink: '#F2E6D6',
    labelInk: '#2F2219',
    tag: 'Crisp laser prints',
    desc: 'Upload lecture notes, lab manuals, and PDF assignments straight from home.',
  },
  {
    name: 'Color Prints',
    line1: 'Color Prints',
    line2: 'Charts / Posters',
    body: '#6B4A35',
    label: '#D9461F',
    ink: '#F6EADB',
    labelInk: '#FFF5EC',
    tag: 'Vibrant & accurate',
    desc: 'High-contrast color decks, diagrams, and exhibition handouts ready on pickup.',
  },
  {
    name: 'SMVITM Live',
    line1: 'SMVITM Live',
    line2: 'Pickup Code',
    body: '#EDE3D3',
    label: '#5C5B42',
    ink: '#2F2219',
    labelInk: '#EFE7DA',
    tag: 'Active · Zero queues',
    desc: 'Get real-time order alerts and walk out with code BBC5F60BEEF7 in seconds.',
  },
  {
    name: 'Trust Score',
    line1: 'Trust Score',
    line2: '100 / 100',
    body: '#D9C6B2',
    label: '#9A5A35',
    ink: '#2F2219',
    labelInk: '#F3E6D6',
    tag: 'Honesty verified',
    desc: 'Protects the print shop from fake payment screenshots and unpaid orders.',
  },
  {
    name: 'Gallery',
    line1: 'Gallery',
    line2: 'Screenshots',
    body: '#B9946F',
    label: '#4F3424',
    ink: '#2F2219',
    labelInk: '#F2E4D2',
    tag: 'Mobile first',
    desc: 'Upload phone screenshots directly to your Printango gallery for instant printing.',
  },
  {
    name: 'Owner Hub',
    line1: 'Owner Hub',
    line2: '44 Orders',
    body: '#E3D3BF',
    label: '#7A4B30',
    ink: '#2F2219',
    labelInk: '#F3E6D6',
    tag: '182 pages · ₹823',
    desc: 'Live queue, Bantakal weather cue, revenue stats, and 0.25% cloud storage.',
  },
];

interface PrintRingCarouselProps {
  /** 0 -> 1 progress during circle reveal */
  revealProgressRef: React.MutableRefObject<number>;
  /** 0 -> 1 smooth active flag for ambient orbit flow */
  active: boolean;
}

const APP_URL = 'https://printangosmvitm.onrender.com';

const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const smooth = (x: number) => x * x * (3 - 2 * x);
const eout = (x: number) => 1 - Math.pow(1 - clamp(x), 3);

function createCardTexture(product: PrintProduct): THREE.CanvasTexture {
  const W = 512;
  const H = 680;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  // Pack background with subtle paper texture sheen
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, product.body);
  bg.addColorStop(1, product.body);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Subtle glossy vertical highlight on left edge
  const sheen = ctx.createLinearGradient(0, 0, W, 0);
  sheen.addColorStop(0, 'rgba(255,255,255,0.14)');
  sheen.addColorStop(0.22, 'rgba(255,255,255,0.02)');
  sheen.addColorStop(0.85, 'rgba(0,0,0,0.04)');
  sheen.addColorStop(1, 'rgba(0,0,0,0.16)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, W, H);

  // Top seal fold line mimicking Coffee Bag crimp
  ctx.strokeStyle = 'rgba(0,0,0,0.16)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 56);
  ctx.lineTo(W, 56);
  ctx.stroke();

  // Mini printer glyph mark
  ctx.save();
  ctx.translate(W / 2, 108);
  ctx.fillStyle = product.ink;
  ctx.globalAlpha = 0.72;
  ctx.beginPath();
  ctx.roundRect(-24, -12, 48, 22, 4);
  ctx.fill();
  ctx.fillRect(-14, -22, 28, 12);
  ctx.fillStyle = product.body;
  ctx.fillRect(-16, 4, 32, 12);
  ctx.restore();

  // Brand title in Fraunces 800
  ctx.fillStyle = product.ink;
  ctx.font = '800 84px "Fraunces", Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('PRINT', W / 2, 222);
  ctx.fillText('ANGO', W / 2, 304);

  // Label box
  const bx = 54;
  const by = 414;
  const bw = 404;
  const bh = 166;
  ctx.fillStyle = product.label;
  ctx.beginPath();
  ctx.roundRect(bx, by, bw, bh, 14);
  ctx.fill();

  // Label text in Manrope
  ctx.fillStyle = product.labelInk;
  ctx.textAlign = 'left';
  ctx.font = '800 34px "Manrope", sans-serif';
  ctx.fillText(product.line1, bx + 28, by + 62);
  ctx.font = '600 29px "Manrope", sans-serif';
  ctx.globalAlpha = 0.9;
  ctx.fillText(product.line2, bx + 28, by + 112);
  ctx.globalAlpha = 1;

  // Stroked badge circle + inner arc on right side of label box
  ctx.strokeStyle = product.labelInk;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(bx + bw - 62, by + bh / 2, 32, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(bx + bw - 62, by + bh / 2, 15, 0.4, 1.7 * Math.PI);
  ctx.stroke();

  // Tiny SMVITM footer line
  ctx.fillStyle = product.ink;
  ctx.globalAlpha = 0.65;
  ctx.textAlign = 'center';
  ctx.font = '600 18px "Manrope", sans-serif';
  ctx.fillText('SMVITM · BANTAKAL', W / 2, 628);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

export const PrintRingCarousel: React.FC<PrintRingCarouselProps> = ({
  revealProgressRef,
  active,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [selectedIndex, setSelectedIndex] = useState(2); // SMVITM Live center
  const targetOffsetRef = useRef(0);
  const currentOffsetRef = useRef(0);

  const goTo = (idx: number) => {
    const wrapped = ((idx % PRINT_PRODUCTS.length) + PRINT_PRODUCTS.length) % PRINT_PRODUCTS.length;
    setSelectedIndex(wrapped);
    // Offset so index 2 is theta=0 when offset=0
    const stepAngle = (Math.PI * 2) / PRINT_PRODUCTS.length;
    const rawTarget = (2 - wrapped) * stepAngle;
    // Pick shortest rotational path
    let delta = rawTarget - targetOffsetRef.current;
    while (delta > Math.PI) delta -= Math.PI * 2;
    while (delta < -Math.PI) delta += Math.PI * 2;
    targetOffsetRef.current += delta;
  };

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.04;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(24, 16 / 9, 10, 12000);

    // Warm studio lighting matching Coffee Spiral
    const hemi = new THREE.HemisphereLight('#fff8f0', '#c8b8a9', 1.15);
    scene.add(hemi);
    const keyLight = new THREE.DirectionalLight('#fff3e4', 1.5);
    keyLight.position.set(-300, 600, 700);
    scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight('#ffd7b8', 0.65);
    rimLight.position.set(420, 180, -350);
    scene.add(rimLight);

    const group = new THREE.Group();
    scene.add(group);

    // Create 6 3D Printango folio packs
    const cardGeo = new THREE.BoxGeometry(332, 444, 62);
    const items = PRINT_PRODUCTS.map((prod) => {
      const frontTex = createCardTexture(prod);
      const sideMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(prod.body).multiplyScalar(0.92),
        roughness: 0.78,
        metalness: 0.04,
        transparent: true,
      });
      const frontMat = new THREE.MeshStandardMaterial({
        map: frontTex,
        roughness: 0.65,
        metalness: 0.03,
        transparent: true,
      });
      const materials = [
        sideMat,
        sideMat.clone(),
        sideMat.clone(),
        sideMat.clone(),
        frontMat,
        sideMat.clone(),
      ];
      const mesh = new THREE.Mesh(cardGeo, materials);
      group.add(mesh);
      return { mesh, materials, frontTex };
    });

    // Rebuild textures once fonts load so Fraunces & Manrope are crisp
    let disposed = false;
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        if (disposed) return;
        items.forEach((item, i) => {
          const fresh = createCardTexture(PRINT_PRODUCTS[i]);
          item.materials[4].map = fresh;
          item.materials[4].needsUpdate = true;
          item.frontTex.dispose();
          item.frontTex = fresh;
        });
      });
    }

    // Glowing Catmull-Rom orbit ribbon (3 TubeGeometry layers!)
    const pts: THREE.Vector3[] = [
      new THREE.Vector3(-1000, 72, -600),
      new THREE.Vector3(-720, 64, -320),
      new THREE.Vector3(-440, 42, -100),
      new THREE.Vector3(-235, 56, 10),
    ];

    const rotEuler = new THREE.Euler(0.98, 0, -0.2);
    const rotQuat = new THREE.Quaternion().setFromEuler(rotEuler);
    const loopCenter = new THREE.Vector3(-30, -90, 0);
    for (let a = -0.62 * Math.PI; a >= -2.56 * Math.PI; a -= 0.1) {
      const p = new THREE.Vector3(Math.cos(a) * 285, 0, Math.sin(a) * 200);
      p.applyQuaternion(rotQuat).add(loopCenter);
      pts.push(p);
    }
    pts.push(
      new THREE.Vector3(250, 34, -30),
      new THREE.Vector3(430, -22, -130),
      new THREE.Vector3(660, -120, -390),
      new THREE.Vector3(960, -200, -640)
    );

    const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
    const orbitUniforms = {
      uTime: { value: 0 },
      uLo: { value: 0 },
      uHi: { value: 1 },
    };

    const tubeDefs: Array<[number, string, number]> = [
      [2.8, '#FFF7EC', 1.0],
      [7, '#F4BE86', 0.48],
      [14, '#E9774A', 0.18],
    ];

    const tubeMeshes = tubeDefs.map(([rad, col, op]) => {
      const geo = new THREE.TubeGeometry(curve, 520, rad, 10, false);
      const mat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: {
          ...orbitUniforms,
          uColor: { value: new THREE.Color(col) },
          uBaseOp: { value: op },
        },
        vertexShader: `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform vec3 uColor;
          uniform float uBaseOp;
          uniform float uTime;
          uniform float uLo;
          uniform float uHi;
          varying vec2 vUv;
          void main() {
            float u = vUv.x;
            float vis = smoothstep(uLo, uLo + 0.02, u) * (1.0 - smoothstep(uHi - 0.004, uHi, u));
            float ends = smoothstep(0.0, 0.08, u) * (1.0 - smoothstep(0.9, 1.0, u));
            float flow = 0.62 + 0.38 * pow(0.5 + 0.5 * sin((3.0 * u - 0.32 * uTime) * 6.28318), 5.0);
            float alpha = uBaseOp * vis * ends * flow;
            gl_FragColor = vec4(uColor * (0.95 + 0.35 * flow), alpha);
          }
        `,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.renderOrder = 3;
      group.add(mesh);
      return { geo, mat };
    });

    let rafId = 0;
    let startTs = performance.now();

    const animate = (now: number) => {
      const elapsed = (now - startTs) / 1000;
      const w = mount.clientWidth || window.innerWidth;
      const h = mount.clientHeight || window.innerHeight;
      const small = w < 820;

      renderer.setSize(w, h, false);

      const RU = small ? Math.min(w / 620, h / 960) : Math.min(w / 1440, h / 728);
      const d = (h / RU / 2) / Math.tan(THREE.MathUtils.degToRad(12));
      camera.aspect = w / Math.max(1, h);
      camera.fov = 24;
      camera.position.set(0, 40, d);
      camera.lookAt(0, 0, 0);
      camera.updateProjectionMatrix();

      // Smoothly ease carousel rotation offset
      currentOffsetRef.current +=
        (targetOffsetRef.current - currentOffsetRef.current) * 0.095;

      // Bag rise during circle reveal
      const rev = clamp(revealProgressRef.current);
      group.position.y = -460 * (1 - eout(rev));

      const rx = small ? 420 : 690;
      const rz = 1140;
      const baseY = -10;
      const step = (Math.PI * 2) / PRINT_PRODUCTS.length;

      items.forEach((item, k) => {
        const theta = (k - 2) * step + currentOffsetRef.current;
        const x = rx * Math.sin(theta);
        const z = rz * (Math.cos(theta) - 1);
        const vis = smooth(clamp((Math.cos(theta) + 0.35) / 0.55));
        item.mesh.position.set(x, baseY + Math.sin(elapsed * 1.4 + k) * 6, z);
        item.mesh.rotation.y = -theta * 0.24;
        item.mesh.visible = vis > 0.02;
        for (const m of item.materials) {
          m.opacity = vis;
        }
      });

      orbitUniforms.uTime.value = elapsed;
      orbitUniforms.uHi.value = clamp(0.2 + rev * 0.8);

      renderer.render(scene, camera);
      rafId = requestAnimationFrame(animate);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      cardGeo.dispose();
      for (const it of items) {
        it.frontTex.dispose();
        it.materials.forEach((m) => m.dispose());
      }
      for (const t of tubeMeshes) {
        t.geo.dispose();
        t.mat.dispose();
      }
      renderer.dispose();
      if (renderer.domElement.parentNode === mount) {
        mount.removeChild(renderer.domElement);
      }
    };
  }, [revealProgressRef, active]);

  const current = PRINT_PRODUCTS[selectedIndex];
  const prev =
    PRINT_PRODUCTS[(selectedIndex - 1 + PRINT_PRODUCTS.length) % PRINT_PRODUCTS.length];
  const next = PRINT_PRODUCTS[(selectedIndex + 1) % PRINT_PRODUCTS.length];

  return (
    <div className="cs-ring-stage">
      {/* Three.js 3D ring canvas */}
      <div ref={mountRef} className="cs-ring-canvas" />

      {/* Curved SVG textPath side labels mirroring Coffee Spiral */}
      <svg
        className="cs-ring-arcs"
        viewBox="0 0 1440 728"
        preserveAspectRatio="xMidYMid meet"
        aria-hidden="true"
      >
        <defs>
          <path id="cs-left-arc" d="M350,348 Q462,258 606,246" fill="none" />
          <path id="cs-right-arc" d="M842,246 Q994,258 1094,352" fill="none" />
        </defs>
        <text className="cs-arc-text">
          <textPath href="#cs-left-arc" startOffset="12%">
            {prev.line1} · {prev.line2}
          </textPath>
        </text>
        <text className="cs-arc-text">
          <textPath href="#cs-right-arc" startOffset="8%">
            {next.line1} · {next.line2}
          </textPath>
        </text>
      </svg>

      {/* Left vertical dot pager */}
      <div className="cs-pager" role="tablist" aria-label="Printango features">
        {PRINT_PRODUCTS.map((p, idx) => (
          <button
            key={p.name}
            type="button"
            role="tab"
            aria-selected={idx === selectedIndex}
            aria-label={`Show ${p.name}`}
            className={`cs-dot ${idx === selectedIndex ? 'is-active' : ''}`}
            onClick={() => goTo(idx)}
          />
        ))}
      </div>

      {/* Bottom active feature info + prev/next + CTA */}
      <div className="cs-ring-info">
        <span className="cs-ring-tag">{current.tag}</span>
        <h3 className="cs-ring-title">{current.name}</h3>
        <p className="cs-ring-desc">{current.desc}</p>
        <div className="cs-ring-actions">
          <button
            type="button"
            className="cs-arrow-btn"
            onClick={() => goTo(selectedIndex - 1)}
            aria-label="Previous item"
          >
            ←
          </button>
          <a
            href={APP_URL}
            target="_blank"
            rel="noreferrer"
            className="cs-cta-pill"
          >
            Open Printango
          </a>
          <button
            type="button"
            className="cs-arrow-btn"
            onClick={() => goTo(selectedIndex + 1)}
            aria-label="Next item"
          >
            →
          </button>
        </div>
      </div>
    </div>
  );
};

export default PrintRingCarousel;
