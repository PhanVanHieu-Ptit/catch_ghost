import { CharacterRig } from './visual/CharacterRig';
import { SpiritModel } from './visual/SpiritModel';
import { ContactDecal, SignalEffect } from './visual/SignalEffects';
import { StationDetails } from './visual/StationDetails';
import { useVisuals } from './visual/VisualContext';
import { approach } from '../config/visual';
import { AnimationManager } from './AnimationManager';
import { playerClips } from './PlayerAnimations';
import { ArtCanvas, Atmosphere } from './visual/ArtCanvas';
import { useRef, useEffect, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Group } from 'three';
import { chamberOrigin } from '@da-hanh/game-core';
import type {
  CooperativeSnapshot,
  MissionNode,
  NetworkPose,
  NetworkWorld,
  ReplicatedPlayer,
} from '@da-hanh/shared';

export interface MultiplayerRenderPort {
  localPose(): ReplicatedPlayer | null;
  sample(id: string, kind: 'players' | 'ghosts'): NetworkPose | null;
}
function Avatar({
  id,
  local,
  port,
  state,
  reducedMotion,
  emote,
  hat,
}: {
  emote?: string | undefined;
  hat?: boolean | undefined;
  id: string;
  local: boolean;
  port: MultiplayerRenderPort;
  state: ReplicatedPlayer;
  reducedMotion: boolean;
}) {
  const group = useRef<Group>(null),
    rig = useRef<Group>(null);
  const upper = useMemo(() => new AnimationManager(), []),
    lower = useMemo(() => new AnimationManager(), []);
  const visuals = useVisuals();
  const minimalMotion = reducedMotion || visuals.reducedMotion;
  useEffect(() => {
    if (rig.current) {
      upper.addPlayer(rig.current, playerClips('upper'));
      lower.addPlayer(rig.current, playerClips('lower'));
    }
    return () => {
      upper.dispose();
      lower.dispose();
    };
  }, [upper, lower]);
  useFrame((_, dt) => {
    const pose = local ? port.localPose() : port.sample(id, 'players');
    if (!pose || !group.current) return;
    group.current.position.set(pose.position.x, pose.position.y, pose.position.z);
    group.current.rotation.y = pose.yaw;
    group.current.rotation.z = emote === 'bow' ? 0.2 : 0;
    if (rig.current) {
      upper.transition(rig.current, state.animation, minimalMotion ? 0 : 0.18);
      lower.transition(
        rig.current,
        ['Walking', 'Running', 'Jumping', 'Falling', 'Incapacitated'].includes(state.animation)
          ? state.animation
          : 'Idle',
        minimalMotion ? 0 : 0.18,
      );
      upper.update(minimalMotion ? 0 : Math.min(dt, 0.1));
      lower.update(minimalMotion ? 0 : Math.min(dt, 0.1));
    }
  });
  return (
    <group ref={group}>
      {hat && (
        <mesh position={[0, 1.85, 0]}>
          <coneGeometry args={[0.65, 0.4, 6]} />
          <meshStandardMaterial color="#d3a9f1" />
        </mesh>
      )}
      {emote === 'wave' && (
        <mesh position={[0.5, 1.4, 0]} rotation={[0, 0, -0.6]}>
          <boxGeometry args={[0.12, 0.6, 0.12]} />
          <meshStandardMaterial color="#efbc77" />
        </mesh>
      )}
      <group ref={rig} position={[0, 0.84, 0]}>
        <CharacterRig
          color={!state.connected ? '#7a7d81' : local ? '#507271' : '#95744e'}
          expression={state.animation}
        />
      </group>
      {state.animation === 'Capturing' && (
        <SignalEffect kind="capture" position={[0, 0.03, -0.7]} />
      )}
      <ContactDecal />
    </group>
  );
}
function Spirit({
  id,
  port,
  captured,
  state,
}: {
  id: string;
  port: MultiplayerRenderPort;
  captured: boolean;
  state: string;
}) {
  const ref = useRef<Group>(null);
  useFrame(() => {
    const pose = port.sample(id, 'ghosts');
    if (ref.current && pose) {
      ref.current.position.set(pose.position.x, 1, pose.position.z);
      ref.current.rotation.y = pose.yaw;
    }
  });
  return (
    <group ref={ref} visible={!captured}>
      <SpiritModel identity={id} state={state} />
    </group>
  );
}
function SlidingGate({ x, open }: { x: number; open: boolean }) {
  const ref = useRef<Group>(null);
  const { reducedMotion } = useVisuals();
  useFrame((_, dt) => {
    if (ref.current)
      ref.current.position.y = reducedMotion
        ? open
          ? -0.5
          : 0.6
        : approach(ref.current.position.y, open ? -0.5 : 0.6, dt, 9);
  });
  return (
    <group ref={ref} position={[x, open ? -0.5 : 0.6, 0]}>
      <mesh castShadow receiveShadow>
        <boxGeometry args={[7.2, 1.2, 0.3]} />
        <meshStandardMaterial color="#507271" roughness={0.95} />
      </mesh>
      <mesh position={[0, 0.3, 0.17]} userData={{ bloom: true }}>
        <boxGeometry args={[6.8, 0.06, 0.025]} />
        <meshStandardMaterial
          color={open ? '#85c9b6' : '#dab06a'}
          emissive={open ? '#85c9b6' : '#dab06a'}
          emissiveIntensity={1.2}
        />
      </mesh>
    </group>
  );
}
function Stage({
  world,
  nodes,
  playerId,
  port,
  reducedMotion,
  cooperation,
  spectatorId,
  receiveSignals,
  muted,
}: {
  cooperation: CooperativeSnapshot | null;
  spectatorId: string | null;
  receiveSignals: boolean;
  muted: readonly string[];
  world: NetworkWorld;
  nodes: readonly MissionNode[];
  playerId: string;
  port: MultiplayerRenderPort;
  reducedMotion: boolean;
}) {
  useFrame(({ camera }) => {
    const p = spectatorId ? port.sample(spectatorId, 'players') : port.localPose();
    if (p) {
      camera.position.set(p.position.x, 11, p.position.z + 9);
      camera.lookAt(p.position.x, 0, p.position.z);
    }
  });
  return (
    <>
      <Atmosphere far={75} lights={false} />{' '}
      {nodes.map((node) => {
        const o = chamberOrigin(node.id, nodes);
        return (
          <group key={node.id} position={[o.x, 0, 0]}>
            <StationDetails length={8} width={8} z={0} />
            <mesh receiveShadow position={[0, -0.15, 0]}>
              <boxGeometry args={[8, 0.3, 8]} />
              <meshStandardMaterial color={node.hazard ? '#483b38' : '#253c43'} />
            </mesh>
            {[-4, 4].map((x) => (
              <mesh key={x} position={[x, 0.5, 0]}>
                <boxGeometry args={[0.15, 1, 8]} />
                <meshStandardMaterial color="#60777a" />
              </mesh>
            ))}
          </group>
        );
      })}
      {Object.values(world.doors).map((d) => (
        <SlidingGate key={d.id} x={d.position.x} open={d.open} />
      ))}
      {Object.values(world.players).map((p) => (
        <Avatar
          key={p.id}
          id={p.id}
          state={p}
          local={p.id === playerId}
          port={port}
          reducedMotion={reducedMotion}
          emote={
            receiveSignals && !muted.includes(p.id)
              ? cooperation?.signals.find((s) => s.type === 'emote' && s.actorId === p.id)?.key
              : undefined
          }
          hat={cooperation?.surprises.some((s) => s.kind === 'appearance' && s.actorId === p.id)}
        />
      ))}
      {receiveSignals &&
        cooperation?.signals
          .filter((s) => s.type === 'ping' && !muted.includes(s.actorId))
          .map((s) => (
            <group key={s.id} position={[s.position.x, 0.1, s.position.z]}>
              <mesh rotation={[-Math.PI / 2, 0, 0]}>
                <ringGeometry args={[0.5, 0.65, 16]} />
                <meshBasicMaterial
                  color={s.key === 'danger' || s.key === 'help' ? '#f6a295' : '#98efd3'}
                />
              </mesh>
              <mesh position={[0, 0.8, 0]}>
                <octahedronGeometry args={[0.2]} />
                <meshBasicMaterial color="#f3dc9b" />
              </mesh>
            </group>
          ))}
      {cooperation?.surprises
        .filter((s) => s.kind === 'illusion')
        .map((s) => (
          <group key={s.id} position={[s.position.x + 1, 1, s.position.z]}>
            <mesh>
              <torusGeometry args={[0.5, 0.12, 6, 12]} />
              <meshStandardMaterial color="#c9aaec" wireframe />
            </mesh>
            <mesh rotation={[0, 0, 0.7]}>
              <octahedronGeometry args={[0.3]} />
              <meshStandardMaterial color="#d5c4ec" transparent opacity={0.6} />
            </mesh>
          </group>
        ))}
      {nodes.map((n) => (
        <mesh
          key={`lantern-${n.id}`}
          position={[chamberOrigin(n.id, nodes).x + 2.8, 2, 2.8]}
          rotation={[
            0,
            0,
            cooperation?.surprises.some((s) => s.kind === 'lantern' && s.nodeId === n.id) ? 0.6 : 0,
          ]}
        >
          <cylinderGeometry args={[0.25, 0.2, 0.6, 6]} />
          <meshStandardMaterial color="#dfbc81" emissive="#7d542e" emissiveIntensity={0.4} />
        </mesh>
      ))}
      {world.effects.map((e) => {
        const node = nodes.find((n) => n.id === e.target);
        return node ? (
          <SignalEffect
            key={e.id}
            kind="anomaly"
            position={[chamberOrigin(node.id, nodes).x, 0.04, 0]}
          />
        ) : null;
      })}
      {world.ghostEffects.map((e) => (
        <SignalEffect key={e.id} kind="anomaly" position={[e.position.x, 0.06, e.position.z]} />
      ))}
      {Object.values(world.ghosts).map((g) => (
        <Spirit
          key={g.id}
          id={g.id}
          port={port}
          captured={g.state === 'Captured'}
          state={g.state}
        />
      ))}
      {Object.values(world.artifacts)
        .filter((a) => !['lost', 'extracted'].includes(a.custody))
        .map((a) => (
          <mesh castShadow key={a.id} position={[a.position.x, a.position.y + 0.3, a.position.z]}>
            <boxGeometry args={[0.4, 0.6, 0.4]} />
            <meshStandardMaterial
              color={a.owner ? '#f2cf8d' : '#ce9e67'}
              flatShading
              roughness={0.95}
            />
          </mesh>
        ))}
    </>
  );
}
export function MultiplayerScene(props: {
  cooperation: CooperativeSnapshot | null;
  spectatorId: string | null;
  receiveSignals: boolean;
  muted: readonly string[];
  world: NetworkWorld;
  nodes: readonly MissionNode[];
  playerId: string;
  port: MultiplayerRenderPort;
  reducedMotion: boolean;
  label: string;
}) {
  return (
    <ArtCanvas aria-label={props.label} camera={{ position: [0, 11, 11], fov: 50 }}>
      <Stage {...props} />
    </ArtCanvas>
  );
}
