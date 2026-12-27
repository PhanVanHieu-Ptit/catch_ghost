import { useMemo } from 'react';
import type { EntityDefinition } from '@da-hanh/game-core';
import { NightshiftTicketCabinet } from './visual/NightshiftAssets';
import { StaticInstances, type InstanceTransform } from './visual/StaticInstances';

/** Ticket-office dressing follows existing solid fixtures, not an independent collision layout. */
export function TicketOfficeDetails({ geometry }: { geometry: readonly EntityDefinition[] }) {
  const shelves = geometry.filter((entity) => entity.id.includes('shelf'));
  const fittings = useMemo(() => {
    const groups = new Map<string, InstanceTransform[]>();
    const box = (
      color: string,
      position: [number, number, number],
      scale: [number, number, number],
    ) => {
      if (!groups.has(color)) groups.set(color, []);
      groups.get(color)!.push({ position, scale });
    };
    // A shift board on the solid centre wall; no opening or interactive target is invented.
    const wall = geometry.find((entity) => entity.id === 'wall.entry-center');
    if (wall) {
      const [x, , z] = wall.position;
      box('#293e3b', [x, 1.55, z + 0.146], [3.6, 1.2, 0.035]);
      for (const px of [-1.79, 1.79])
        box('#ac8b57', [x + px, 1.55, z + 0.172], [0.035, 1.24, 0.022]);
      for (const py of [0.96, 2.14]) box('#ac8b57', [x, py, z + 0.172], [3.6, 0.035, 0.022]);
      for (let i = 0; i < 7; i++) {
        const px = x - 1.45 + i * 0.48;
        box('#d9ccac', [px, 1.45, z + 0.17], [0.39, 0.67, 0.009]);
        box('#a69e7e', [px, 1.755, z + 0.179], [0.11, 0.035, 0.008]);
        for (let line = 0; line < 4; line++)
          box(
            '#57615a',
            [px, 1.6 - line * 0.1, z + 0.179],
            [0.27 - (line % 2) * 0.08, 0.012, 0.004],
          );
        if (i !== 5) box('#697568', [px, 1.18, z + 0.179], [0.15, 0.025, 0.004]);
      }
    }
    for (const e of geometry.filter((entity) => entity.id.includes('low-'))) {
      const [x, y, z] = e.position;
      // Counter overlays remain within the existing solid top/footprint.
      box('#465d56', [x, y + e.size[1] / 2 - 0.035, z], [e.size[0], 0.07, e.size[2]]);
      for (const side of [-1, 1]) {
        box('#af9566', [x, y + 0.18, z + side * (e.size[2] / 2 - 0.01)], [1.9, 0.025, 0.01]);
        for (let i = 0; i < 4; i++)
          box(
            '#35504b',
            [x - 0.77 + i * 0.51, y - 0.1, z + side * (e.size[2] / 2 - 0.01)],
            [0.46, 0.68, 0.01],
          );
      }
    }
    return [...groups];
  }, [geometry]);
  return (
    <>
      {shelves.map((e) => (
        <group
          key={e.id}
          position={[e.position[0], e.position[1] - e.size[1] / 2, e.position[2]]}
          scale={[e.size[0] / 3.6, e.size[1] / 2.1, e.size[2] / 1.1]}
        >
          <NightshiftTicketCabinet />
        </group>
      ))}
      {fittings.map(([color, transforms]) => (
        <StaticInstances key={color} transforms={transforms}>
          <boxGeometry />
          <meshStandardMaterial color={color} roughness={0.92} />
        </StaticInstances>
      ))}
    </>
  );
}
