import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import type { Group, Object3D } from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import type { PlayerState } from '@da-hanh/game-core';
import { ModelPipeline } from './ModelPipeline';
import { useVisuals } from './VisualContext';
import { CharacterRig } from './CharacterRig';
import { InvestigatorPresentation, type InvestigatorExpression } from './InvestigatorPresentation';

export type ModelStatus = 'loading' | 'ready' | 'fallback';
type AssetName = 'mai-khue' | 'ma-chuong' | 'ticket-cabinet';
interface ModelOwner {
  attach(model: GLTF): void;
  dispose(): void;
}
const noOwner: ModelOwner = { attach: () => undefined, dispose: () => undefined };

/** Loaded objects never enter a global cache. Late completions are released by ModelPipeline. */
function NightshiftAsset({
  asset,
  owner = noOwner,
  onStatus,
  children,
}: {
  asset: AssetName;
  owner?: ModelOwner;
  onStatus?: ((status: ModelStatus) => void) | undefined;
  children?: ReactNode;
}) {
  const root = useRef<Group>(null),
    fallback = useRef<Group>(null);
  const [showFallback, setShowFallback] = useState(true);
  const { gl, invalidate } = useThree();
  const { quality } = useVisuals();
  const low = quality === 'low';
  useEffect(() => {
    const pipeline = new ModelPipeline(gl, import.meta.env.BASE_URL);
    const target = root.current,
      shell = fallback.current;
    let active = true,
      scene: Object3D | undefined;
    if (shell) shell.visible = true;
    onStatus?.('loading');
    void Promise.resolve()
      .then(async () => {
        if (!active) return;
        setShowFallback(true);
        const model = await pipeline.load(
          `${import.meta.env.BASE_URL}assets/models/nightshift/${asset}${low ? '-low' : ''}.glb`,
        );
        if (!active) return;
        scene = model.scene;
        // Bounds of a skin depend on pose. Small owning scenes do not use stale bind-pose culling.
        scene.traverse((object) => {
          object.frustumCulled = false;
        });
        owner.attach(model);
        target?.add(scene);
        if (shell) shell.visible = false;
        setShowFallback(false);
        onStatus?.('ready');
        invalidate();
      })
      .catch(() => {
        if (active) {
          onStatus?.('fallback');
          invalidate();
        }
      });
    return () => {
      active = false;
      if (scene) target?.remove(scene);
      owner.dispose();
      pipeline.dispose();
    };
  }, [gl, invalidate, asset, low, owner, onStatus]);
  return (
    <group ref={root}>
      <group ref={fallback}>{showFallback ? children : null}</group>
    </group>
  );
}

export function NightshiftInvestigator({
  state = 'Idle',
  expression = 'neutral',
  paused = false,
  onStatus,
}: {
  state?: PlayerState;
  expression?: InvestigatorExpression;
  paused?: boolean;
  onStatus?: ((status: ModelStatus) => void) | undefined;
}) {
  const presenter = useMemo(() => new InvestigatorPresentation(), []);
  const { reducedMotion } = useVisuals();
  useFrame((_, dt) => presenter.update(state, expression, dt, reducedMotion, paused));
  return (
    <NightshiftAsset asset="mai-khue" owner={presenter} onStatus={onStatus}>
      <group position={[0, 0.79, 0]} rotation={[0, Math.PI, 0]}>
        <CharacterRig color="#397e78" variant="quiet" expression={state} />
      </group>
    </NightshiftAsset>
  );
}

export function NightshiftTicketCabinet() {
  return (
    <NightshiftAsset asset="ticket-cabinet">
      <mesh position={[0, 1.05, 0]}>
        <boxGeometry args={[3.6, 2.1, 1.1]} />
        <meshStandardMaterial color="#344f4c" roughness={0.9} />
      </mesh>
    </NightshiftAsset>
  );
}

export function NightshiftBellSpirit({
  state,
  paused = false,
  fallback,
}: {
  state: string;
  paused?: boolean;
  fallback: ReactNode;
}) {
  const root = useRef<Group>(null),
    segments = useRef<Object3D | null>(null),
    phase = useRef(0);
  const { reducedMotion } = useVisuals();
  const owner = useMemo<ModelOwner>(
    () => ({
      attach: (model) => {
        segments.current = model.scene.getObjectByName('bellSegments') ?? null;
      },
      dispose: () => {
        segments.current = null;
      },
    }),
    [],
  );
  useFrame((_, dt) => {
    if (!root.current || paused) return;
    if (!reducedMotion) phase.current += Math.min(dt, 0.1);
    const threatening = ['Alert', 'Chase', 'Hunt', 'Interact', 'Attacking'].includes(state);
    root.current.position.y = reducedMotion ? 0 : Math.sin(phase.current * 1.5) * 0.035;
    root.current.rotation.z = reducedMotion
      ? 0
      : Math.sin(phase.current * (threatening ? 3 : 0.8)) * (threatening ? 0.07 : 0.025);
    if (segments.current) {
      segments.current.scale.y = state === 'Weakened' ? 0.7 : threatening ? 1.18 : 1;
      segments.current.rotation.y = reducedMotion ? 0 : Math.sin(phase.current * 0.7) * 0.08;
    }
  });
  return (
    <group ref={root} visible={state !== 'Captured'}>
      <NightshiftAsset asset="ma-chuong" owner={owner}>
        {fallback}
      </NightshiftAsset>
    </group>
  );
}
