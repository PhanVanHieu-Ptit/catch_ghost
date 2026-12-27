import { useMemo } from 'react';
import { RepeatWrapping, SRGBColorSpace } from 'three';
import type { EntityDefinition } from '@da-hanh/game-core';
import { StaticInstances, type InstanceTransform } from './visual/StaticInstances';

type Surface = 'plaster' | 'tile' | 'wood';
/** Seeded local paint, damp and grain. CanvasTexture children are owned/disposed by R3F. */
function surfaceCanvas(kind: Surface) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;
  let seed = kind === 'plaster' ? 13 : kind === 'tile' ? 71 : 29;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  ctx.fillStyle = kind === 'plaster' ? '#a2a39a' : kind === 'tile' ? '#707b77' : '#928069';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2400; i++) {
    const x = random() * 256,
      y = random() * 256;
    ctx.fillStyle = random() > 0.5 ? '#e1d6b814' : '#15232717';
    ctx.fillRect(x, y, 1 + random() * 2, 1 + random() * 2);
  }
  if (kind === 'plaster') {
    for (let i = 0; i < 28; i++) {
      const x = random() * 256,
        y = random() * 256;
      const radius = 10 + random() * 42;
      const stain = ctx.createRadialGradient(x, y, 0, x, y, radius);
      stain.addColorStop(0, '#303e3a38');
      stain.addColorStop(1, '#303e3a00');
      ctx.fillStyle = stain;
      ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
      ctx.fillStyle = '#34433b12';
      ctx.fillRect(x, y, 2, random() * 70);
    }
    ctx.strokeStyle = '#424c4428';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(180, 0);
    ctx.lineTo(165, 32);
    ctx.lineTo(175, 60);
    ctx.lineTo(156, 85);
    ctx.stroke();
  } else if (kind === 'tile') {
    ctx.strokeStyle = '#c5c6ac35';
    ctx.lineWidth = 2;
    ctx.strokeRect(3, 3, 250, 250);
    for (let i = 0; i < 60; i++) {
      ctx.strokeStyle = '#192b3028';
      ctx.lineWidth = random() * 2;
      const x = random() * 256,
        y = random() * 256;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + random() * 40, y + random() * 8);
      ctx.stroke();
    }
    const dirt = ctx.createLinearGradient(0, 0, 0, 256);
    dirt.addColorStop(0, '#0c252733');
    dirt.addColorStop(0.2, '#0c252700');
    dirt.addColorStop(1, '#0c25272b');
    ctx.fillStyle = dirt;
    ctx.fillRect(0, 0, 256, 256);
  } else {
    for (let i = 0; i < 90; i++) {
      ctx.strokeStyle = i % 2 ? '#2e2c2930' : '#c6b18d28';
      ctx.lineWidth = random() * 2;
      const y = random() * 256;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(80, y - 8, 160, y + 6, 256, y);
      ctx.stroke();
    }
    for (const y of [0, 64, 128, 192, 255]) {
      ctx.fillStyle = '#34322c';
      ctx.fillRect(0, y, 256, 2);
    }
  }
  return canvas;
}
export function ArchiveMaterial({ kind, color = '#ffffff' }: { kind: Surface; color?: string }) {
  const canvas = useMemo(() => surfaceCanvas(kind), [kind]);
  return (
    <meshStandardMaterial color={color} roughness={0.94}>
      <canvasTexture
        attach="map"
        args={[canvas]}
        colorSpace={SRGBColorSpace}
        wrapS={RepeatWrapping}
        wrapT={RepeatWrapping}
        anisotropy={2}
      />
    </meshStandardMaterial>
  );
}
/** The same solid bounds as the physics world, with scene-owned surface materials. */
export function ArchiveShell({ geometry }: { geometry: readonly EntityDefinition[] }) {
  const groups = useMemo(() => {
    const result = new Map<
      string,
      { kind: Surface; color: string; transforms: InstanceTransform[] }
    >();
    for (const e of geometry) {
      if (e.kind === 'door') continue;
      const kind: Surface = e.id.includes('low-') ? 'wood' : e.id === 'floor' ? 'tile' : 'plaster';
      const color = e.id.startsWith('wall.')
        ? '#84938b'
        : e.id.includes('shelf')
          ? '#565e57'
          : '#ffffff';
      const key = kind + color;
      if (!result.has(key)) result.set(key, { kind, color, transforms: [] });
      result.get(key)!.transforms.push({ position: e.position, scale: e.size });
    }
    return [...result.entries()];
  }, [geometry]);
  return (
    <>
      {groups.map(([key, group]) => (
        <StaticInstances key={key} transforms={group.transforms} receiveShadow>
          <boxGeometry />
          <ArchiveMaterial kind={group.kind} color={group.color} />
        </StaticInstances>
      ))}
    </>
  );
}
