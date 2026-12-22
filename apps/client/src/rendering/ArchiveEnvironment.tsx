import { useEffect, useMemo } from 'react';
import { CanvasTexture, SRGBColorSpace } from 'three';
import type { EntityDefinition } from '@da-hanh/game-core';
import { StaticInstances, type InstanceTransform } from './visual/StaticInstances';

export interface ArchiveLabels {
  archive: string;
  west: string;
  east: string;
  exit: string;
}

/** Local canvas lettering: no font download, gameplay state or persistent GPU cache. */
export function ArchiveSign({
  text,
  position,
  rotation = [0, 0, 0],
  width = 2.8,
  color = '#dccba4',
}: {
  text: string;
  position: [number, number, number];
  rotation?: [number, number, number];
  width?: number;
  color?: string;
}) {
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 192;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#172a2b';
      ctx.fillRect(0, 0, 1024, 192);
      ctx.strokeStyle = color;
      ctx.lineWidth = 3;
      ctx.strokeRect(12, 12, 1000, 168);
      ctx.fillStyle = color;
      ctx.font = '600 58px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, 512, 98, 950);
    }
    const value = new CanvasTexture(canvas);
    value.colorSpace = SRGBColorSpace;
    return value;
  }, [text, color]);
  useEffect(() => () => texture.dispose(), [texture]);
  return (
    <mesh position={position} rotation={rotation}>
      <planeGeometry args={[width, (width * 192) / 1024]} />
      <meshBasicMaterial map={texture} toneMapped={false} />
    </mesh>
  );
}

/** Surface dressing follows existing collision boxes; it never adds blockers or loot. */
export function ArchiveEnvironment({
  geometry,
  labels,
}: {
  geometry: readonly EntityDefinition[];
  labels: ArchiveLabels;
}) {
  const clusters = useMemo(() => {
    const groups = new Map<string, InstanceTransform[]>();
    const box = (
      color: string,
      position: [number, number, number],
      scale: [number, number, number],
    ) => {
      if (!groups.has(color)) groups.set(color, []);
      groups.get(color)!.push({ position, scale });
    };
    // Tile seams and small wear variations remain coplanar with the authored floor.
    for (let x = -11; x <= 11; x += 2) {
      for (let z = -15; z <= 7; z += 2) {
        const alternate = ((x + z + 26) / 2) % 3 === 0;
        box(alternate ? '#344749' : '#2c3d40', [x, 0.003, z], [1.97, 0.005, 1.97]);
      }
    }
    for (const e of geometry) {
      if (e.id.startsWith('wall.')) {
        const [x, , z] = e.position;
        const [w, , d] = e.size;
        box('#23383b', [x, 0.38, z], [w + 0.014, 0.76, d + 0.014]);
        box('#9b865d', [x, 0.79, z], [w + 0.025, 0.035, d + 0.025]);
        box('#2b3d3d', [x, 3.12, z], [w + 0.025, 0.18, d + 0.025]);
        // Fine plaster joints create scale without covering an aperture.
        const horizontal = w > d;
        const length = horizontal ? w : d;
        for (let offset = -length / 2 + 1.25; offset < length / 2; offset += 2.5) {
          box(
            '#405554',
            [x + (horizontal ? offset : 0), 1.96, z + (horizontal ? 0 : offset)],
            horizontal ? [0.018, 2.2, d + 0.018] : [w + 0.018, 2.2, 0.018],
          );
        }
      }
      if (e.id.includes('shelf')) {
        const [x, , z] = e.position;
        // Drawer faces fit the solid shelf silhouette: no see-through shelves over solid colliders.
        for (const side of [-1, 1]) {
          for (let row = 0; row < 3; row++) {
            for (let col = 0; col < 5; col++) {
              const px = x - 1.43 + col * 0.71;
              const py = 0.39 + row * 0.59;
              box(
                (row + col) % 3 === 0 ? '#8f7c5e' : '#647573',
                [px, py, z + side * 0.552],
                [0.65, 0.51, 0.025],
              );
              box('#c9bc94', [px, py + 0.06, z + side * 0.57], [0.26, 0.085, 0.012]);
              box('#253739', [px, py - 0.07, z + side * 0.58], [0.14, 0.035, 0.025]);
            }
          }
        }
        for (const side of [-1, 1]) box('#2a3534', [x + side * 1.76, 1.05, z], [0.065, 2.12, 1.11]);
      }
      if (e.id.includes('low-')) {
        const [x, y, z] = e.position;
        for (const dx of [-0.73, 0, 0.73]) box('#918366', [x + dx, y, z], [0.035, 1.31, 1.21]);
        box('#b3a17d', [x, y + 0.66, z], [2.2, 0.025, 1.2]);
        box('#c4b48c', [x, y, z + 0.605], [0.4, 0.3, 0.012]);
      }
      if (e.id.includes('cover.hide')) {
        const [x, y, z] = e.position;
        for (const dz of [-0.255, 0.255]) {
          box('#1d3037', [x, y, z + dz], [0.025, 2.1, 0.012]);
          for (let i = 0; i < 5; i++)
            box('#182b30', [x, 1.65 + i * 0.07, z + dz], [1.45, 0.022, 0.012]);
          box('#c8b17b', [x + 0.75, 1, z + dz], [0.035, 0.22, 0.025]);
        }
      }
    }
    // Roof beams stay above the wall/camera volume. A dark roof gives practical lights context.
    box('#17272e', [0, 3.7, -4], [24, 0.1, 24]);
    for (const z of [5, -1, -7, -13]) {
      box('#293b3d', [0, 3.5, z], [24, 0.22, 0.16]);
      box('#8b7958', [0, 3.35, z], [24, 0.05, 0.045]);
    }
    // Guide paint on the floor leads through the real doorways and back to extraction.
    for (const x of [-5, 5]) {
      for (let z = -14; z < 6; z += 1.5) box('#a59461', [x, 0.01, z], [0.075, 0.008, 0.65]);
    }
    for (const x of [-5, 5]) {
      box('#26332f', [x, 3.31, 0.25], [2.65, 0.11, 0.45]);
      box('#e6c88e', [x, 3.24, 0.25], [1.9, 0.025, 0.21]);
    }
    return [...groups];
  }, [geometry]);
  return (
    <>
      {clusters.map(([color, transforms]) => (
        <StaticInstances key={color} transforms={transforms}>
          <boxGeometry />
          <meshStandardMaterial color={color} roughness={0.92} />
        </StaticInstances>
      ))}
      <ArchiveSign text={labels.archive} position={[0, 2.42, 0.14]} width={5.6} />
      <ArchiveSign text={labels.west} position={[-5, 2.78, 0.16]} width={1.7} />
      <ArchiveSign text={labels.east} position={[5, 2.78, 0.16]} width={1.7} />
      <ArchiveSign
        text={labels.exit}
        position={[0, 2.6, 7.83]}
        rotation={[0, Math.PI, 0]}
        color="#9fe3bd"
      />
      <ArchiveSign
        text={labels.exit}
        position={[0.17, 1.8, -8]}
        rotation={[0, Math.PI / 2, 0]}
        width={2}
        color="#9fe3bd"
      />
      <ArchiveSign
        text={labels.exit}
        position={[-0.17, 1.8, -8]}
        rotation={[0, -Math.PI / 2, 0]}
        width={2}
        color="#9fe3bd"
      />
      <pointLight position={[0, 2.9, 3]} color="#efc488" intensity={45} distance={15} decay={2} />
    </>
  );
}

/** Presentation only; the session continues to own the actual spotlight and battery. */
export function FieldTorch() {
  return (
    <group position={[0.28, -0.27, -0.65]} rotation={[-Math.PI / 2, 0, -0.1]}>
      <mesh position={[0, -0.08, 0]}>
        <cylinderGeometry args={[0.048, 0.043, 0.22, 8]} />
        <meshStandardMaterial color="#233c3c" roughness={0.72} />
      </mesh>
      <mesh position={[0, 0.06, 0]}>
        <cylinderGeometry args={[0.075, 0.05, 0.07, 8]} />
        <meshStandardMaterial color="#b5a071" metalness={0.4} roughness={0.55} />
      </mesh>
      <mesh position={[0, 0.096, 0]} userData={{ fieldLens: true }}>
        <cylinderGeometry args={[0.061, 0.061, 0.006, 12]} />
        <meshStandardMaterial color="#d5d8be" roughness={0.25} />
      </mesh>
      <mesh position={[0, -0.16, 0.04]} rotation={[0, 0, -0.18]}>
        <boxGeometry args={[0.1, 0.14, 0.08]} />
        <meshStandardMaterial color="#35423c" roughness={1} />
      </mesh>
      <mesh position={[0, -0.25, 0.055]}>
        <boxGeometry args={[0.12, 0.12, 0.1]} />
        <meshStandardMaterial color="#2b4a50" roughness={1} />
      </mesh>
    </group>
  );
}
