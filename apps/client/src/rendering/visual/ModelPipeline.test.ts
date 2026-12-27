import { expect, it, vi } from 'vitest';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import {
  Bone,
  BoxGeometry,
  Group,
  Mesh,
  SkinnedMesh,
  Skeleton,
  MeshStandardMaterial,
  Texture,
  type WebGLRenderer,
} from 'three';
import { disposeModel } from './ModelPipeline.js';
it('disposes shared geometry/material/texture exactly once for each owning model', () => {
  const root = new Group(),
    geometry = new BoxGeometry(),
    texture = new Texture(),
    material = new MeshStandardMaterial({ map: texture });
  root.add(new Mesh(geometry, material), new Mesh(geometry, [material, material]));
  const g = vi.spyOn(geometry, 'dispose'),
    m = vi.spyOn(material, 'dispose'),
    t = vi.spyOn(texture, 'dispose');
  disposeModel(root);
  expect(g).toHaveBeenCalledTimes(1);
  expect(m).toHaveBeenCalledTimes(1);
  expect(t).toHaveBeenCalledTimes(1);
});

it('releases a late model after disposal and rejects loads on a closed owner', async () => {
  const { ModelPipeline } = await import('./ModelPipeline.js');
  const renderer = { extensions: { has: () => false } } as unknown as WebGLRenderer;
  const pipeline = new ModelPipeline(renderer, '/game/');
  const root = new Group(),
    geometry = new BoxGeometry(),
    material = new MeshStandardMaterial();
  root.add(new Mesh(geometry, material));
  let finish!: (value: GLTF) => void;
  vi.spyOn(pipeline.loader, 'loadAsync').mockReturnValue(
    new Promise<GLTF>((resolve) => {
      finish = resolve;
    }),
  );
  const geometryDisposal = vi.spyOn(geometry, 'dispose');
  const pending = pipeline.load('/game/model.glb');
  pipeline.dispose();
  pipeline.dispose();
  finish({ scene: root } as GLTF);
  await expect(pending).rejects.toThrow('cancelled');
  expect(geometryDisposal).toHaveBeenCalledTimes(1);
  await expect(pipeline.load('/game/other.glb')).rejects.toThrow('disposed');
});

it('releases a skeleton and its GPU bone texture once even when shared by two skins', () => {
  const skeleton = new Skeleton([new Bone()]);
  skeleton.computeBoneTexture();
  const texture = skeleton.boneTexture!;
  const release = vi.spyOn(texture, 'dispose');
  const geometry = new BoxGeometry(),
    material = new MeshStandardMaterial(),
    root = new Group();
  for (let i = 0; i < 2; i++) {
    const skin = new SkinnedMesh(geometry, material);
    skin.skeleton = skeleton;
    root.add(skin);
  }
  disposeModel(root);
  expect(release).toHaveBeenCalledTimes(1);
  expect(skeleton.boneTexture).toBeNull();
});
