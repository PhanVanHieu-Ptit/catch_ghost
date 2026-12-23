import { describe, expect, it } from 'vitest';
import { BufferAttribute, BufferGeometry } from 'three';
import {
  spiritCowl,
  spiritFace,
  spiritHand,
  spiritMantle,
  spiritShroud,
  spiritSleeve,
  type SpiritSurface,
} from './spiritGeometry.js';
import { spiritMaterialPixels } from './spiritMaterials.js';

function validate(surface: SpiritSurface) {
  const vertices = surface.positions.length / 3;
  expect(Array.from(surface.positions).every(Number.isFinite)).toBe(true);
  expect(Array.from(surface.colors).every((value) => value >= 0 && value <= 1)).toBe(true);
  expect(surface.colors.length).toBe(surface.positions.length);
  expect(surface.uvs.length).toBe(vertices * 2);
  expect(Array.from(surface.uvs).every((value) => value >= 0 && value <= 1)).toBe(true);
  expect(Array.from(surface.indices).every((index) => index < vertices)).toBe(true);
  const geometry = new BufferGeometry();
  try {
    geometry.setAttribute('position', new BufferAttribute(surface.positions, 3));
    geometry.setIndex(new BufferAttribute(surface.indices, 1));
    geometry.computeVertexNormals();
    geometry.computeBoundingSphere();
    expect(Array.from(geometry.getAttribute('normal').array).every(Number.isFinite)).toBe(true);
    expect(geometry.boundingSphere!.radius).toBeLessThan(1.5);
  } finally {
    geometry.dispose();
  }
}

describe('spirit presentation surfaces', () => {
  it('produces finite indexed meshes, valid UVs and bounded normals at both LODs', () => {
    for (const detailed of [false, true])
      for (const variant of [0, 1, 2]) {
        for (const surface of [
          spiritShroud(variant, detailed),
          spiritCowl(variant, detailed),
          spiritFace(detailed),
          spiritMantle(variant),
          spiritHand(-1),
          spiritHand(1),
          spiritSleeve(-1),
          spiritSleeve(1),
        ])
          validate(surface);
      }
  });

  it('reduces geometry cost on Low and keeps the complete spirit below its vertex budget', () => {
    const vertexCount = (detailed: boolean) =>
      [
        spiritShroud(0, detailed),
        spiritCowl(0, detailed),
        spiritFace(detailed),
        spiritMantle(0),
        spiritHand(-1),
        spiritHand(1),
        spiritSleeve(-1),
        spiritSleeve(1),
      ].reduce((sum, mesh) => sum + mesh.positions.length / 3, 0);
    expect(vertexCount(false)).toBeLessThan(vertexCount(true) * 0.7);
    expect(vertexCount(true)).toBeLessThan(8500);
  });

  it('keeps the face front along +Z with inward eye cavities and outward nose', () => {
    const face = spiritFace();
    const nearestZ = (x: number, y: number) => {
      let distance = Infinity,
        z = 0;
      for (let i = 0; i < face.positions.length; i += 3) {
        const px = face.positions[i]!,
          py = face.positions[i + 1]!,
          pz = face.positions[i + 2]!;
        const d = Math.hypot(px - x, py - y);
        if (pz > 0 && d < distance) {
          distance = d;
          z = pz;
        }
      }
      return z;
    };
    expect(nearestZ(0, 0.005)).toBeGreaterThan(nearestZ(0.077, 0.052) + 0.07);
  });
});

describe('original material maps', () => {
  it.each(['cloth', 'skin'] as const)(
    'generates reproducible opaque %s maps without browser resources',
    (kind) => {
      const first = spiritMaterialPixels(kind, 32),
        second = spiritMaterialPixels(kind, 32);
      expect(first.color).toEqual(second.color);
      expect(first.bump).toEqual(second.bump);
      expect(first.color.length).toBe(32 * 32 * 4);
      const heights = new Set<number>();
      for (let i = 0; i < first.color.length; i += 4) {
        expect(first.color[i + 3]).toBe(255);
        expect(first.bump[i + 3]).toBe(255);
        heights.add(first.bump[i]!);
      }
      expect(heights.size).toBeGreaterThan(8);
    },
  );

  it('rejects unbounded or invalid texture sizes before allocating pixel buffers', () => {
    for (const size of [0, -1, 15, 512, Infinity, NaN])
      expect(() => spiritMaterialPixels('cloth', size)).toThrow();
  });
});
