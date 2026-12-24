import { describe, expect, it } from 'vitest';
import { DataTexture, Group, Mesh, MeshBasicMaterial, Sprite, SpriteMaterial } from 'three';
import { sourceTextureBytes } from './source-textures.js';

describe('source texture estimates', () => {
  it('includes the sprite atlas and counts shared mesh/sprite textures once', () => {
    const texture = new DataTexture(new Uint8Array(16 * 8 * 4), 16, 8);
    texture.generateMipmaps = true;
    const scene = new Group();
    scene.add(new Sprite(new SpriteMaterial({ map: texture })));
    scene.add(new Mesh(undefined, new MeshBasicMaterial({ map: texture })));
    expect(sourceTextureBytes(scene)).toBeCloseTo(16 * 8 * 4 * (4 / 3));
    texture.dispose();
  });
  it('excludes render targets and handles unloaded textures', () => {
    const texture = new DataTexture(new Uint8Array(16), 2, 2);
    texture.isRenderTargetTexture = true;
    const scene = new Group();
    scene.add(new Sprite(new SpriteMaterial({ map: texture })));
    scene.add(new Sprite(new SpriteMaterial()));
    expect(sourceTextureBytes(scene)).toBe(0);
    texture.dispose();
  });
});
