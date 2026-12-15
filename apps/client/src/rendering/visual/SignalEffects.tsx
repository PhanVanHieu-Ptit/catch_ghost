import { useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  Sphere,
  Vector3,
  DynamicDrawUsage,
  Object3D,
  type Group,
  type InstancedMesh,
  type Mesh,
} from 'three';
import { palette } from '../../config/visual';
import { useVisuals } from './VisualContext';
export function Dust({ paused = false }: { paused?: boolean }) {
  const { budget, reducedMotion } = useVisuals();
  const mesh = useRef<InstancedMesh>(null),
    time = useRef(0);
  const dirty = useRef(true);
  const dummy = useMemo(() => new Object3D(), []);
  const bounds = useMemo(() => new Sphere(new Vector3(0, 1.6, -3), 9), []);
  const seeds = useMemo(
    () =>
      Array.from({ length: budget.particles }, (_, i) => ({
        x: Math.sin(i * 127.1) * 3.2,
        z: Math.cos(i * 311.7) * 8 - 3,
        phase: i * 0.618,
        scale: 0.008 + (i % 3) * 0.004,
      })),
    [budget.particles],
  );
  useLayoutEffect(() => {
    dirty.current = true;
    mesh.current?.instanceMatrix.setUsage(DynamicDrawUsage);
  }, [paused, reducedMotion, budget.particles]);
  useFrame((_, dt) => {
    if (!mesh.current || ((paused || reducedMotion) && !dirty.current)) return;
    dirty.current = false;
    if (!paused && !reducedMotion) time.current += Math.min(dt, 0.1);
    for (let i = 0; i < budget.particles; i++) {
      const seed = seeds[i]!;
      dummy.position.set(seed.x, 0.3 + ((seed.phase + time.current * 0.025) % 1) * 2.6, seed.z);
      dummy.scale.setScalar(seed.scale);
      dummy.updateMatrix();
      mesh.current.setMatrixAt(i, dummy.matrix);
    }
    mesh.current.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh
      ref={mesh}
      args={[undefined, undefined, budget.particles]}
      boundingSphere={bounds}
    >
      <octahedronGeometry args={[1, 0]} />
      <meshBasicMaterial color={palette.brass} transparent opacity={0.28} depthWrite={false} />
    </instancedMesh>
  );
}
/** Always includes a static geometric cue, even with zero decorative motion. */
export function SignalEffect({
  kind,
  position,
  progress = 0,
  paused = false,
}: {
  kind: 'capture' | 'anomaly';
  position: [number, number, number];
  progress?: number;
  paused?: boolean;
}) {
  const { reducedMotion, reducedFlashes, budget } = useVisuals();
  const root = useRef<Group>(null),
    motes = useRef<InstancedMesh>(null),
    ring = useRef<Mesh>(null),
    time = useRef(0);
  const dirty = useRef(true);
  const dummy = useMemo(() => new Object3D(), []);
  const count = Math.floor(budget.particles / 4);
  const bounds = useMemo(() => new Sphere(new Vector3(0, 0.8, 0), 1.6), []);
  useLayoutEffect(() => {
    dirty.current = true;
    motes.current?.instanceMatrix.setUsage(DynamicDrawUsage);
  }, [paused, reducedMotion, reducedFlashes, kind, count]);
  useLayoutEffect(() => {
    if (root.current) root.current.position.set(...position);
  }, [position]);
  useFrame((_, dt) => {
    if ((paused || reducedMotion) && !dirty.current) return;
    dirty.current = false;
    if (!paused && !reducedMotion) time.current += Math.min(dt, 0.1);
    const t = time.current;
    if (ring.current) {
      ring.current.rotation.z = reducedMotion ? 0 : t * 0.25;
      ring.current.scale.setScalar(
        reducedFlashes || reducedMotion ? 1 : 1 + Math.sin(t * 1.5) * 0.04,
      );
    }
    for (let i = 0; i < count; i++) {
      const phase = (i / count + (reducedMotion ? 0 : t * 0.13)) % 1;
      const radius = kind === 'capture' ? 0.9 - phase * 0.6 : 0.7 + phase * 0.5;
      const angle = i * 2.399 + (reducedMotion ? 0 : t * 0.35);
      dummy.position.set(Math.cos(angle) * radius, phase * 1.6, Math.sin(angle) * radius);
      dummy.scale.setScalar(0.025);
      dummy.updateMatrix();
      motes.current?.setMatrixAt(i, dummy.matrix);
    }
    if (motes.current) motes.current.instanceMatrix.needsUpdate = true;
  });
  return (
    <group ref={root} position={position}>
      <mesh ref={ring} rotation={[-Math.PI / 2, 0, 0]} userData={{ bloom: true }}>
        <ringGeometry args={[0.72, 0.78, kind === 'capture' ? 6 : 3]} />
        <meshBasicMaterial
          color={kind === 'capture' ? palette.stable : palette.resonance}
          toneMapped={false}
        />
      </mesh>
      <mesh position={[0, 0.08, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.3 + Math.max(0, Math.min(1, progress)) * 0.3, 0.64, 24]} />
        <meshBasicMaterial
          color={kind === 'capture' ? palette.stable : palette.resonance}
          transparent
          opacity={0.3}
          depthWrite={false}
        />
      </mesh>
      <instancedMesh
        ref={motes}
        args={[undefined, undefined, count]}
        userData={{ bloom: true }}
        boundingSphere={bounds}
      >
        <octahedronGeometry args={[1]} />
        <meshBasicMaterial
          color={kind === 'capture' ? palette.stable : palette.resonance}
          toneMapped={false}
        />
      </instancedMesh>
    </group>
  );
}
/** Analytic soft contact decal: no depth capture, stable on low tier and mobile. */
export function ContactDecal({ radius = 0.45 }: { radius?: number }) {
  const { budget } = useVisuals();
  return budget.contactShadows ? (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.018, 0]} scale={radius}>
      <planeGeometry args={[2, 2]} />
      <shaderMaterial
        transparent
        depthWrite={false}
        vertexShader={
          'varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}'
        }
        fragmentShader={
          'varying vec2 vUv; void main(){float a=1.-smoothstep(.05,.5,distance(vUv,vec2(.5)));gl_FragColor=vec4(.025,.035,.05,a*.26);}'
        }
      />
    </mesh>
  ) : null;
}
