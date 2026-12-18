import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { PerspectiveCamera } from '@react-three/drei';
import type { Group, Mesh, SpotLight } from 'three';
import type { EntityRegistry, EngineInput, LiteRun, PlayerController } from '@da-hanh/game-core';
import { CameraController, type CameraClip } from './CameraController';
import { ArtCanvas } from './visual/ArtCanvas';
import { SpiritModel } from './visual/SpiritModel';
import { StaticInstances } from './visual/StaticInstances';
import { VisualContext, useVisuals } from './visual/VisualContext';
import { qualityPresets } from '../config/visual';

interface Props {
  registry: EntityRegistry;
  motor: PlayerController;
  input: EngineInput;
  run: LiteRun;
  previousGhost: { x: number; z: number };
  eyeOffset(): number;
  clipCamera: CameraClip;
  onFrame(delta: number): number;
  onReady(canvas: HTMLCanvasElement): void;
  onFailure(): void;
  paused: boolean;
  fieldOfView: number;
  label: string;
}
function World(props: Props) {
  const { gl } = useThree();
  const controller = useMemo(() => new CameraController(), []);
  const ghost = useRef<Group>(null),
    lamp = useRef<SpotLight>(null),
    aim = useRef<Group>(null),
    lampTarget = useRef<Group>(null);
  const lootMeshes = useRef(new Map<string, Mesh>()),
    doorMeshes = useRef(new Map<string, Mesh>());
  const onReady = props.onReady,
    onFailure = props.onFailure;
  useEffect(() => {
    const failed = (event: Event) => {
      event.preventDefault();
      onFailure();
    };
    gl.domElement.addEventListener('webglcontextlost', failed);
    onReady(gl.domElement);
    if (lamp.current && lampTarget.current) lamp.current.target = lampTarget.current;
    return () => gl.domElement.removeEventListener('webglcontextlost', failed);
  }, [gl, onReady, onFailure]);
  const clusters = useMemo(() => {
    const result = new Map<
      string,
      { position: [number, number, number]; scale: [number, number, number] }[]
    >();
    for (const entity of props.registry.entities.values()) {
      if (
        !entity.definition.id.startsWith('wall.') &&
        !entity.definition.id.startsWith('cover.') &&
        entity.definition.id !== 'floor'
      )
        continue;
      const key = entity.definition.color;
      if (!result.has(key)) result.set(key, []);
      result
        .get(key)!
        .push({ position: [...entity.definition.position], scale: [...entity.definition.size] });
    }
    return [...result];
  }, [props.registry]);
  useFrame(({ camera }, delta) => {
    const alpha = props.onFrame(delta),
      player = props.registry.require('player');
    controller.update(
      camera,
      player,
      props.input,
      alpha,
      props.eyeOffset(),
      props.motor,
      props.paused ? 0 : delta,
      false,
      false,
      props.clipCamera,
    );
    if (aim.current) {
      aim.current.position.copy(camera.position);
      aim.current.quaternion.copy(camera.quaternion);
    }
    if (lamp.current)
      lamp.current.intensity =
        props.run.light > 0.5 && props.run.flashlight && !props.run.hidden ? 20 : 0;
    for (const item of props.run.layout.loot) {
      const mesh = lootMeshes.current.get(item.id);
      if (mesh) {
        mesh.visible = item.custody === 'world';
        mesh.position.set(item.position.x, item.position.y, item.position.z);
      }
    }
    for (const [id, mesh] of doorMeshes.current) {
      const p = props.registry.require(id).position;
      mesh.position.set(p.x, p.y, p.z);
    }
    const g = props.run.ghosts.ghosts.get('lite-spirit');
    if (g && ghost.current) {
      ghost.current.position.set(
        props.previousGhost.x + (g.position.x - props.previousGhost.x) * alpha,
        1.1,
        props.previousGhost.z + (g.position.z - props.previousGhost.z) * alpha,
      );
      ghost.current.rotation.y = g.heading;
    }
  });
  const currentGhost = props.run.ghosts.ghosts.get('lite-spirit');
  return (
    <>
      <PerspectiveCamera makeDefault fov={props.fieldOfView} near={0.06} far={65} />
      <color attach="background" args={['#101b24']} />
      <fog attach="fog" args={['#101b24', 9, 34]} />
      <hemisphereLight args={['#b8d5d0', '#27313a', 0.75]} />
      <directionalLight position={[3, 10, 5]} intensity={1.05} color="#e9d0a7" />
      <group ref={aim}>
        <spotLight
          ref={lamp}
          position={[0.15, -0.12, 0]}
          intensity={20}
          angle={0.55}
          penumbra={0.7}
          distance={16}
          color="#fff1cf"
        />
        <group ref={lampTarget} position={[0, 0, -10]} />
      </group>
      {clusters.map(([color, transforms]) => (
        <StaticInstances key={color} transforms={transforms}>
          <boxGeometry />
          <meshStandardMaterial color={color} roughness={1} flatShading />
        </StaticInstances>
      ))}
      {[...props.registry.entities.values()]
        .filter((e) => e.definition.id.startsWith('door.'))
        .map((e) => (
          <mesh
            key={e.definition.id}
            ref={(mesh) => {
              if (mesh) doorMeshes.current.set(e.definition.id, mesh);
              else doorMeshes.current.delete(e.definition.id);
            }}
            position={[e.position.x, e.position.y, e.position.z]}
            scale={[...e.definition.size]}
          >
            <boxGeometry />
            <meshStandardMaterial color={e.definition.color} roughness={0.9} />
          </mesh>
        ))}
      {props.run.layout.loot.map((item) => (
        <mesh
          key={item.id}
          ref={(mesh) => {
            if (mesh) lootMeshes.current.set(item.id, mesh);
            else lootMeshes.current.delete(item.id);
          }}
          position={[item.position.x, item.position.y, item.position.z]}
        >
          {item.behavior === 'rattle' ? (
            <cylinderGeometry args={[0.15, 0.25, 0.6, 6]} />
          ) : item.behavior === 'glow' ? (
            <boxGeometry args={[0.4, 0.6, 0.1]} />
          ) : (
            <cylinderGeometry args={[0.24, 0.21, 0.45, 8]} />
          )}
          <meshStandardMaterial
            color={item.color}
            emissive={item.color}
            emissiveIntensity={0.18}
            flatShading
          />
        </mesh>
      ))}
      {props.run.config.map.hiding.map((h) => (
        <group key={h.id} position={[...h.position]}>
          <mesh>
            <boxGeometry args={[0.25, 1.4, 0.25]} />
            <meshStandardMaterial color="#38545d" />
          </mesh>
          <mesh position={[0, 0.3, 0.14]}>
            <boxGeometry args={[0.17, 0.14, 0.03]} />
            <meshBasicMaterial color="#85c9b6" />
          </mesh>
        </group>
      ))}
      {props.run.config.map.boxes
        .filter((b) => b.kind === 'door')
        .map((b) => (
          <mesh key={b.id} position={[b.position[0] - 1.3, 0.95, 0.25]}>
            <boxGeometry args={[0.28, 0.4, 0.24]} />
            <meshStandardMaterial color="#dab06a" emissive="#dab06a" emissiveIntensity={0.25} />
          </mesh>
        ))}
      <group position={[...props.run.config.map.exit]}>
        <mesh>
          <boxGeometry args={[1.2, 1.4, 0.4]} />
          <meshStandardMaterial color="#38545d" />
        </mesh>
        <mesh position={[0, 0.35, -0.23]}>
          <boxGeometry args={[0.8, 0.14, 0.04]} />
          <meshBasicMaterial color="#85c9b6" />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.82, 0]}>
          <ringGeometry args={[1.75, 1.86, 24]} />
          <meshBasicMaterial color="#85c9b6" />
        </mesh>
      </group>
      <group ref={ghost}>
        <SpiritModel
          identity="ma-chuong"
          state={currentGhost?.state ?? 'Dormant'}
          color="#dab06a"
          paused={props.paused || !props.run.active}
        />
      </group>
    </>
  );
}
export default function LiteScene(props: Props) {
  const preferences = useVisuals();
  // Lite caps presentation cost; accessibility preferences survive this cap.
  const lite = useMemo(
    () => ({
      ...preferences,
      quality: 'low' as const,
      budget: qualityPresets.low,
      adaptiveResolution: true,
    }),
    [preferences],
  );
  return (
    <VisualContext value={lite}>
      <ArtCanvas aria-label={props.label} fallback={<p role="alert">{props.label}</p>}>
        <World {...props} />
      </ArtCanvas>
    </VisualContext>
  );
}
