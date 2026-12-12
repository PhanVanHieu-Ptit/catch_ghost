import { useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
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
    legs = useRef<Group>(null);
  useFrame(({ clock }) => {
    const pose = local ? port.localPose() : port.sample(id, 'players');
    if (!pose || !group.current) return;
    group.current.position.set(pose.position.x, pose.position.y, pose.position.z);
    group.current.rotation.y = pose.yaw;
    group.current.scale.y =
      state.animation === 'Crouching' ? 0.7 : state.animation === 'Incapacitated' ? 0.4 : 1;
    group.current.rotation.z = emote === 'bow' ? 0.2 : 0;
    if (!reducedMotion && emote === 'cheer') group.current.position.y += 0.12;
    if (legs.current)
      legs.current.rotation.x =
        !reducedMotion && ['Walking', 'Running'].includes(state.animation)
          ? Math.sin(clock.elapsedTime * (state.animation === 'Running' ? 14 : 8)) * 0.25
          : 0;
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
      <mesh position={[0, 0.85, 0]}>
        <capsuleGeometry args={[0.25, 0.65, 4, 8]} />
        <meshStandardMaterial
          color={!state.connected ? '#7a7d81' : local ? '#83ddc2' : '#efbc77'}
        />
      </mesh>
      <mesh position={[0, 1.45, 0.17]}>
        <boxGeometry args={[0.3, 0.12, 0.18]} />
        <meshStandardMaterial color="#f4f5e9" />
      </mesh>
      <group ref={legs} position={[0, 0.25, 0]}>
        {[-0.15, 0.15].map((x) => (
          <mesh key={x} position={[x, 0, 0]}>
            <boxGeometry args={[0.18, 0.5, 0.2]} />
            <meshStandardMaterial color="#25373e" />
          </mesh>
        ))}
      </group>
    </group>
  );
}
function Spirit({
  id,
  port,
  captured,
}: {
  id: string;
  port: MultiplayerRenderPort;
  captured: boolean;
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
      <mesh>
        <sphereGeometry args={[0.55, 12, 8]} />
        <meshStandardMaterial color="#a4addd" transparent opacity={0.8} />
      </mesh>
      <mesh position={[0, -0.5, 0]}>
        <coneGeometry args={[0.5, 1, 8]} />
        <meshStandardMaterial color="#a4addd" transparent opacity={0.6} />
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
      <color attach="background" args={['#0b181e']} />
      <ambientLight intensity={1.2} />
      <directionalLight position={[2, 10, 5]} intensity={2} />
      {nodes.map((node) => {
        const o = chamberOrigin(node.id, nodes);
        return (
          <group key={node.id} position={[o.x, 0, 0]}>
            <mesh position={[0, -0.15, 0]}>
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
        <mesh key={d.id} position={[d.position.x, d.open ? 0.06 : 0.6, 0]}>
          <boxGeometry args={[7.2, d.open ? 0.1 : 1.2, 0.3]} />
          <meshStandardMaterial color={d.open ? '#4c9582' : '#d6a765'} />
        </mesh>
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
      {world.ghostEffects.map((e) => (
        <mesh
          key={e.id}
          position={[e.position.x, 0.1, e.position.z]}
          rotation={[-Math.PI / 2, 0, 0]}
        >
          <ringGeometry args={[0.6, 0.8, 24]} />
          <meshBasicMaterial color="#c6b7ee" />
        </mesh>
      ))}
      {Object.values(world.ghosts).map((g) => (
        <Spirit key={g.id} id={g.id} port={port} captured={g.state === 'Captured'} />
      ))}
      {Object.values(world.artifacts)
        .filter((a) => !['lost', 'extracted'].includes(a.custody))
        .map((a) => (
          <mesh key={a.id} position={[a.position.x, a.position.y + 0.3, a.position.z]}>
            <boxGeometry args={[0.4, 0.6, 0.4]} />
            <meshStandardMaterial color={a.owner ? '#f2cf8d' : '#ce9e67'} />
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
    <Canvas
      aria-label={props.label}
      camera={{ position: [0, 11, 11], fov: 50 }}
      dpr={[1, 1.5]}
      gl={{ antialias: true }}
    >
      <Stage {...props} />
    </Canvas>
  );
}
