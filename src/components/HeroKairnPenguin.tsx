import React, { Component, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Environment, Lightformer, useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';

const KAIRN_GLB_PATH = '/models/kairn-penguin.glb';
const TARGET_HEIGHT = 2.55;

class PenguinErrorBoundary extends Component<
  { children: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }
  componentDidCatch() {
    // Graceful fallback if GLB fails
  }
  render() {
    if (this.state.hasError) return null;
    return this.props.children;
  }
}

const InteractiveKairnPenguin: React.FC<{
  pointerRef: React.MutableRefObject<{ x: number; y: number }>;
  hopRef: React.MutableRefObject<number>;
}> = ({ pointerRef, hopRef }) => {
  const { viewport } = useThree();
  const groupRef = useRef<THREE.Group>(null);
  const smoothRef = useRef({ x: 0, y: 0, hop: 0 });
  const { scene } = useGLTF(KAIRN_GLB_PATH);

  const { clonedScene, modelScale, groundOffsetY } = useMemo(() => {
    const clone = SkeletonUtils.clone(scene);

    clone.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.frustumCulled = false;
      }
    });

    clone.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(clone);
    const size = new THREE.Vector3();
    box.getSize(size);
    const scale = size.y > 0.001 ? TARGET_HEIGHT / size.y : 1;
    const offsetY = -box.min.y * scale - 1.25;

    return {
      clonedScene: clone,
      modelScale: scale,
      groundOffsetY: offsetY,
    };
  }, [scene]);

  useFrame(({ clock }, delta) => {
    const group = groupRef.current;
    if (!group) return;

    const t = clock.elapsedTime;
    const dt = Math.min(delta, 0.05);

    smoothRef.current.x = THREE.MathUtils.damp(
      smoothRef.current.x,
      pointerRef.current.x,
      5.2,
      dt
    );
    smoothRef.current.y = THREE.MathUtils.damp(
      smoothRef.current.y,
      pointerRef.current.y,
      5.2,
      dt
    );

    // Decay playful click-hop impulse
    if (hopRef.current > 0.001) {
      hopRef.current = Math.max(0, hopRef.current - dt * 2.8);
    }
    const hopArc = Math.sin(hopRef.current * Math.PI) * 0.24;

    const lx = smoothRef.current.x;
    const ly = smoothRef.current.y;
    const isCompact = viewport.width < 4.6;

    // Frame cleanly on the right side of the hero on desktop, centered softly on mobile
    const baseX = isCompact ? 0 : viewport.width * 0.31;
    const baseScale = isCompact ? 0.72 : 0.94;

    group.scale.setScalar(baseScale);
    group.position.set(
      baseX + lx * 0.14,
      groundOffsetY + Math.sin(t * 1.65) * 0.028 + hopArc - ly * 0.06,
      0
    );
    // Expressive cursor-tracking turn & lean
    group.rotation.set(
      ly * 0.2 + Math.sin(t * 1.2) * 0.018,
      -0.28 + lx * 0.52,
      -lx * 0.09
    );
  });

  return (
    <group ref={groupRef} position={[0, groundOffsetY, 0]} rotation={[0, -0.28, 0]}>
      <primitive object={clonedScene} scale={modelScale} />
    </group>
  );
};

export const HeroKairnPenguin: React.FC = () => {
  const wrapRef = useRef<HTMLDivElement>(null);
  const pointerRef = useRef({ x: 0, y: 0 });
  const hopRef = useRef(0);
  const [inView, setInView] = useState(true);
  const isMobile =
    typeof window !== 'undefined' &&
    (window.matchMedia?.('(pointer: coarse)').matches || window.innerWidth <= 768);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(
      ([entry]) => setInView(entry.isIntersecting),
      { threshold: 0.01 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const [hasWebGL] = useState<boolean>(() => {
    if (typeof document === 'undefined') return false;
    try {
      const c = document.createElement('canvas');
      return !!(c.getContext('webgl2') || c.getContext('webgl'));
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      const nx = (e.clientX / (window.innerWidth || 1)) * 2 - 1;
      const ny = (e.clientY / (window.innerHeight || 1)) * 2 - 1;
      pointerRef.current.x = THREE.MathUtils.clamp(nx, -1, 1);
      pointerRef.current.y = THREE.MathUtils.clamp(ny, -1, 1);
    };

    const onClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && target.closest('#hero') && !target.closest('button, a')) {
        hopRef.current = 1;
      }
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('click', onClick);

    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('click', onClick);
    };
  }, []);

  if (!hasWebGL) return null;

  return (
    <div ref={wrapRef} className="rp-hero-penguin" aria-hidden="true">
      <PenguinErrorBoundary>
        <Canvas
          frameloop={inView ? 'always' : 'never'}
          shadows={!isMobile}
          dpr={isMobile ? [1, 1] : [1, 2]}
          camera={{ position: [0, 0.22, 4.35], fov: 36 }}
          gl={{ alpha: true, antialias: !isMobile, powerPreference: 'high-performance' }}
          style={{ pointerEvents: 'none' }}
        >
          <ambientLight intensity={0.85} color="#eef6ff" />
          <directionalLight position={[2.8, 4.5, 4.0]} intensity={1.7} color="#ffffff" />
          <directionalLight position={[-3.2, 2.0, 2.2]} intensity={1.1} color="#bfe4ff" />
          <spotLight
            position={[-2.4, 3.0, -2.5]}
            intensity={2.4}
            angle={0.7}
            penumbra={0.8}
            color="#44dafd"
          />
          <Suspense fallback={null}>
            <Environment resolution={isMobile ? 128 : 256} frames={1}>
              <Lightformer
                form="rect"
                intensity={2.4}
                color="#ffffff"
                position={[0, 4, 3]}
                scale={[8, 4, 1]}
                target={[0, 0, 0]}
              />
              <Lightformer
                form="rect"
                intensity={2.1}
                color="#44dafd"
                position={[-4, 1.5, 2]}
                scale={[5, 4, 1]}
                target={[0, 0, 0]}
              />
              <Lightformer
                form="rect"
                intensity={1.5}
                color="#cce4ff"
                position={[4, 2, -2]}
                scale={[6, 4, 1]}
                target={[0, 0, 0]}
              />
            </Environment>
            <InteractiveKairnPenguin pointerRef={pointerRef} hopRef={hopRef} />
          </Suspense>
        </Canvas>
      </PenguinErrorBoundary>
    </div>
  );
};

useGLTF.preload(KAIRN_GLB_PATH);

export default HeroKairnPenguin;
