import { ArtCanvas, Atmosphere } from './visual/ArtCanvas';
import { StaticInstances, type InstanceTransform } from './visual/StaticInstances';
import { Component, useMemo, type PropsWithChildren } from 'react';
import { Line, OrbitControls } from '@react-three/drei';
import type { GeneratedMap } from '@da-hanh/shared';

class PreviewBoundary extends Component<
  PropsWithChildren<{ message: string }>,
  { failed: boolean }
> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override render() {
    return this.state.failed ? <p role="alert">{this.props.message}</p> : this.props.children;
  }
}
/** Read-only blockout of the very same boxes consumed by collision validation/Rapier. */
export default function MapPreview({
  map,
  navigation,
  spawns,
  colliders,
  route,
  selected,
  failureMessage,
}: {
  map: GeneratedMap;
  navigation: boolean;
  spawns: boolean;
  colliders: boolean;
  route: readonly string[];
  selected: string;
  failureMessage: string;
}) {
  const xs = map.rooms.map((r) => r.position.x),
    zs = map.rooms.map((r) => r.position.z);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2,
    cz = (Math.min(...zs) + Math.max(...zs)) / 2;
  const span = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs), 24);
  const routePoints = route.flatMap((id) => {
    const n = map.navigation.nodes.find((n) => n.id === id);
    return n ? [[n.position.x, 0.25, n.position.z] as [number, number, number]] : [];
  });
  const clusters = useMemo(() => {
    const groups = new Map<
      string,
      { color: string; wireframe: boolean; transforms: InstanceTransform[] }
    >();
    for (const c of map.colliders) {
      const color =
        c.kind === 'floor'
          ? c.roomId === selected
            ? '#406c65'
            : '#243c40'
          : c.kind === 'wall'
            ? '#85a7a1'
            : '#ba9465';
      const wireframe = colliders && c.kind !== 'floor';
      const key = `${c.roomId}/${color}/${wireframe}`;
      let cluster = groups.get(key);
      if (!cluster) groups.set(key, (cluster = { color, wireframe, transforms: [] }));
      cluster.transforms.push({
        position: [c.position.x, c.position.y, c.position.z],
        scale: [c.size.x, c.size.y, c.size.z],
      });
    }
    return [...groups.entries()];
  }, [map, selected, colliders]);
  return (
    <PreviewBoundary message={failureMessage}>
      <ArtCanvas
        frameloop="demand"
        camera={{
          position: [cx + span * 0.7, span * 1.25, cz + span],
          fov: 50,
          near: 0.1,
          far: 2000,
        }}
        fallback={<p role="alert">{failureMessage}</p>}
      >
        <Atmosphere far={span * 8} lights={false} />
        {clusters.map(([key, cluster]) => (
          <StaticInstances key={key} transforms={cluster.transforms} castShadow receiveShadow>
            <boxGeometry />
            <meshStandardMaterial
              color={cluster.color}
              wireframe={cluster.wireframe}
              flatShading
              roughness={0.95}
            />
          </StaticInstances>
        ))}
        {navigation &&
          map.navigation.edges.map((e, i) => {
            const a = map.navigation.nodes.find((n) => n.id === e.from)!,
              b = map.navigation.nodes.find((n) => n.id === e.to)!;
            return (
              <Line
                key={i}
                points={[
                  [a.position.x, 0.22, a.position.z],
                  [b.position.x, 0.22, b.position.z],
                ]}
                color="#edb86b"
                lineWidth={1}
              />
            );
          })}
        {routePoints.length > 1 && <Line points={routePoints} color="#85ffb6" lineWidth={3} />}
        {spawns &&
          [map.playerSpawn, ...map.loot, ...map.ghosts, ...map.events, map.extraction].map((s) => (
            <mesh key={s.id} position={[s.position.x, 0.65, s.position.z]}>
              <sphereGeometry args={[s.radius, 12, 8]} />
              <meshStandardMaterial
                color={
                  s.kind === 'player'
                    ? '#ffffff'
                    : s.kind === 'loot'
                      ? '#edb86b'
                      : s.kind === 'ghost'
                        ? '#bba5ec'
                        : s.kind === 'event'
                          ? '#ffaaa1'
                          : '#85ffb6'
                }
              />
            </mesh>
          ))}
        <OrbitControls
          target={[cx, 0, cz]}
          enableDamping={false}
          minDistance={5}
          maxDistance={span * 5}
          maxPolarAngle={Math.PI / 2.1}
        />
      </ArtCanvas>
    </PreviewBoundary>
  );
}
