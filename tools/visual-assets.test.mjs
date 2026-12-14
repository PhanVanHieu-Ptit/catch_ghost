import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const requireClient = createRequire(new URL('../apps/client/package.json', import.meta.url));
const { GLTFLoader } = await import(requireClient.resolve('three/addons/loaders/GLTFLoader.js'));
test('shipped GLB parses with baked vertex colors and bounded geometry', async () => {
  const bytes = await readFile(
    new URL('../apps/client/public/assets/models/shift-lantern.glb', import.meta.url),
  );
  const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
  const model = await new GLTFLoader().parseAsync(buffer, '');
  let count = 0;
  model.scene.traverse((object) => {
    if (object.isMesh) {
      assert.equal(
        object.geometry.getAttribute('color').count,
        object.geometry.getAttribute('position').count,
      );
      assert.ok(object.geometry.boundingBox.max.y < 0.5);
      assert.equal(object.material.type, 'MeshBasicMaterial'); // Baked irradiance is not lit twice.
      object.geometry.dispose();
      object.material.dispose();
      count++;
    }
  });
  assert.ok(count > 0);
});
test('external-buffer glTF LOD has fewer vertices and every buffer range is valid', async () => {
  const folder = new URL('../apps/client/public/assets/models/', import.meta.url);
  const low = JSON.parse(await readFile(new URL('shift-lantern-low.gltf', folder), 'utf8'));
  const buffer = await readFile(new URL(low.buffers[0].uri, folder));
  const high = await readFile(new URL('shift-lantern.glb', folder));
  const highJsonLength = high.readUInt32LE(12);
  const highJson = JSON.parse(high.subarray(20, 20 + highJsonLength).toString('utf8'));
  assert.ok(low.accessors[0].count < highJson.accessors[0].count);
  assert.equal(low.buffers[0].byteLength, buffer.length);
  for (const view of low.bufferViews) assert.ok(view.byteOffset + view.byteLength <= buffer.length);
});
