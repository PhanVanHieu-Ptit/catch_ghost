import { ArtifactEffects, type ArtifactVisualState } from './ArtifactEffects';
import { useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Grid, PerspectiveCamera } from '@react-three/drei';
import {
  BufferAttribute,
  BufferGeometry,
  LineBasicMaterial,
  Quaternion,
  SphereGeometry,
  CylinderGeometry,
  type AmbientLight,
  type Mesh,
  type MeshBasicMaterial,
} from 'three';
import type {
  EngineInput,
  EntityRegistry,
  PrototypeDefinition,
  PlayerController,
  PhysicsObjectSystem,
  InteractionDetector,
} from '@da-hanh/game-core';
import type { AssetManager } from './AssetManager';
import { CameraController, type CameraClip } from './CameraController';
import { PlayerAvatar } from './PlayerAvatar';

export interface RenderFrame {
  alpha: number;
  input: EngineInput;
  paused: boolean;
}
interface GameCanvasProps {
  artifact?: ArtifactVisualState | undefined;
  fallbackMessage: string;
  registry: EntityRegistry;
  config: PrototypeDefinition;
  motor: PlayerController;
  objects: PhysicsObjectSystem;
  interaction: InteractionDetector;
  input: EngineInput;
  clipCamera: CameraClip;
  thirdPerson: boolean;
  bobbing: boolean;
  paused: boolean;
  assets: AssetManager;
  debug: boolean;
  reducedMotion: boolean;
  quality: 'low' | 'high';
  onReady(canvas: HTMLCanvasElement): void;
  onFrame(delta: number, calls: number): RenderFrame;
  getDebug(): { vertices: Float32Array; colors: Float32Array };
  onFailure(): void;
}
const rotationScratch = new Quaternion();
function updateTransforms(
  meshes: Map<string, Mesh>,
  registry: EntityRegistry,
  alpha: number,
): void {
  for (const [id, mesh] of meshes) {
    const entity = registry.require(id);
    mesh.visible = entity.active;
    mesh.quaternion.copy(entity.previousRotation);
    rotationScratch.copy(entity.rotation);
    mesh.quaternion.slerp(rotationScratch, alpha);
    mesh.position.set(
      entity.previous.x + (entity.position.x - entity.previous.x) * alpha,
      entity.previous.y + (entity.position.y - entity.previous.y) * alpha,
      entity.previous.z + (entity.position.z - entity.previous.z) * alpha,
    );
  }
}
function WorldView(props: GameCanvasProps) {
  const ambient = useRef<AmbientLight>(null);
  const primitive = props.artifact?.definition.model.primitive;
  const artifactGeometry = useMemo(
    () =>
      primitive === 'sphere'
        ? new SphereGeometry(0.5, 16, 12)
        : primitive === 'cylinder'
          ? new CylinderGeometry(0.5, 0.5, 1, 16)
          : null,
    [primitive],
  );
  useEffect(() => () => artifactGeometry?.dispose(), [artifactGeometry]);
  const meshes = useRef(new Map<string, Mesh>());
  const renderFrame = useRef<RenderFrame>({ alpha: 0, input: props.input, paused: props.paused });
  const cameraController = useMemo(() => new CameraController(), []);
  const preview = useRef<Mesh>(null);
  const debugGeometry = useMemo(() => {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(65536 * 3), 3));
    geometry.setAttribute('color', new BufferAttribute(new Float32Array(65536 * 4), 4));
    geometry.setDrawRange(0, 0);
    return geometry;
  }, []);
  const debugMaterial = useMemo(
    () =>
      new LineBasicMaterial({
        vertexColors: true,
        depthTest: false,
        transparent: true,
        opacity: 0.8,
      }),
    [],
  );
  const debugClock = useRef(1);
  const { gl } = useThree();
  const { onReady, onFailure, reducedMotion } = props;
  useEffect(() => {
    onReady(gl.domElement);
    const failed = (event: Event) => {
      event.preventDefault();
      onFailure();
    };
    gl.domElement.addEventListener('webglcontextlost', failed);
    return () => gl.domElement.removeEventListener('webglcontextlost', failed);
  }, [gl, onReady, onFailure]);
  useEffect(
    () => () => {
      debugGeometry.dispose();
      debugMaterial.dispose();
    },
    [debugGeometry, debugMaterial],
  );
  useFrame(({ camera }, delta) => {
    const frame = props.onFrame(delta, gl.info.render.calls);
    renderFrame.current = frame;
    cameraController.update(
      camera,
      props.registry.require('player'),
      frame.input,
      frame.alpha,
      props.config.eyeOffset -
        (props.motor.crouched
          ? 2 * (props.config.playerHalfHeight - props.config.controller.crouchHalfHeight)
          : 0),
      props.motor,
      frame.paused ? 0 : delta,
      props.thirdPerson,
      props.bobbing && !reducedMotion && !frame.paused,
      props.clipCamera,
    );
    updateTransforms(meshes.current, props.registry, frame.alpha);
    const dim = props.artifact
      ? [...props.artifact.effects.values()].find(
          (e) => e.behavior.type === 'environment' && e.behavior.event === 'lightDim',
        )
      : undefined;
    if (ambient.current) {
      const nearby = props.artifact && camera.position.distanceTo(props.artifact.instance.position);
      const target =
        dim?.behavior.type === 'environment' &&
        nearby !== undefined &&
        nearby <= dim.behavior.radius
          ? 0.75 * (1 - dim.behavior.strength)
          : 0.75;
      ambient.current.intensity += (target - ambient.current.intensity) * Math.min(1, delta * 3);
    }
    const held = props.objects.held('player');
    const placement = props.objects.preview('player', props.config.reach);
    if (preview.current) {
      preview.current.visible = Boolean(held && placement);
      if (held && placement) {
        preview.current.position.copy(placement.position);
        preview.current.quaternion.copy(placement.rotation);
        preview.current.scale.set(...props.registry.require(held.id).definition.size);
        const material = preview.current.material as MeshBasicMaterial;
        material.color.set(placement.valid ? '#71e7ac' : '#f09678');
      }
    }
    props.assets.setInteractionTarget(props.interaction.target);
    if (props.debug) {
      debugClock.current += delta;
      if (debugClock.current >= 0.25) {
        debugClock.current = 0;
        const data = props.getDebug();
        const position = debugGeometry.getAttribute('position') as BufferAttribute;
        const color = debugGeometry.getAttribute('color') as BufferAttribute;
        const count = Math.min(data.vertices.length / 3, position.count);
        (position.array as Float32Array).set(data.vertices.subarray(0, count * 3));
        (color.array as Float32Array).set(data.colors.subarray(0, count * 4));
        position.needsUpdate = true;
        color.needsUpdate = true;
        debugGeometry.setDrawRange(0, count);
      }
    }
  }, -2);
  return (
    <>
      <mesh ref={preview} visible={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshBasicMaterial color="#71e7ac" wireframe transparent opacity={0.8} />
      </mesh>
      {props.artifact && <ArtifactEffects state={props.artifact} />}
      <PlayerAvatar
        player={props.registry.require('player')}
        motor={props.motor}
        input={props.input}
        visible={props.thirdPerson}
        frame={renderFrame}
        reducedMotion={reducedMotion}
      />
      <PerspectiveCamera makeDefault fov={70} near={0.05} far={60} position={[0, 1.55, 3.5]} />
      <color attach="background" args={['#0a191f']} />
      <fog attach="fog" args={['#0a191f', 7, 24]} />
      <ambientLight ref={ambient} intensity={0.75} color="#9cbabc" />
      <hemisphereLight args={['#b7dfdd', '#263033', 1]} />
      <directionalLight
        position={[1, 3.2, 3]}
        intensity={1.6}
        color="#ffddb1"
        castShadow={props.quality === 'high'}
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-6}
        shadow-camera-right={6}
        shadow-camera-top={7}
        shadow-camera-bottom={-12}
      />
      <pointLight position={[-2, 2.8, 1]} intensity={20} distance={10} color="#e7bc7c" />
      <pointLight position={[0, 2.6, -5]} intensity={15} distance={9} color="#79cfca" />
      <pointLight position={[0, 1.6, -9]} intensity={7} distance={4} color="#66d4b9" />
      {[...props.registry.entities.values()]
        .filter((entity) => entity.definition.kind !== 'player')
        .map((entity) => (
          <mesh
            key={entity.definition.id}
            ref={(mesh) => {
              if (mesh) meshes.current.set(entity.definition.id, mesh);
              else meshes.current.delete(entity.definition.id);
            }}
            geometry={
              entity.definition.id === 'pickup' && artifactGeometry
                ? artifactGeometry
                : props.assets.box
            }
            material={props.assets.materials.get(entity.definition.id)!}
            position={entity.definition.position}
            scale={entity.definition.size}
            castShadow
            receiveShadow
            dispose={null}
          />
        ))}
      <Grid
        position={[0, 0.015, 2]}
        args={[7.7, 7.7]}
        cellSize={1}
        sectionSize={4}
        cellColor="#57716b"
        sectionColor="#778a73"
        fadeDistance={18}
      />
      {[1, -4.5, -8].map((z) => (
        <mesh key={z} position={[0, 3.2, z]}>
          <boxGeometry args={[1.1, 0.06, 0.18]} />
          <meshStandardMaterial color="#edc68a" emissive="#eacb8f" emissiveIntensity={2} />
        </mesh>
      ))}
      <mesh position={[0.57, 1.1, -1.88]}>
        <boxGeometry args={[0.08, 0.2, 0.06]} />
        <meshStandardMaterial color="#172c2c" />
      </mesh>
      {props.debug && (
        <lineSegments
          geometry={debugGeometry}
          material={debugMaterial}
          frustumCulled={false}
          renderOrder={10}
          dispose={null}
        />
      )}
    </>
  );
}
export function GameCanvas(props: GameCanvasProps) {
  return (
    <Canvas
      aria-label="3D"
      shadows={props.quality === 'high'}
      dpr={props.quality === 'low' ? 1 : [1, 1.5]}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      fallback={<span>{props.fallbackMessage}</span>}
    >
      <WorldView {...props} />
    </Canvas>
  );
}
