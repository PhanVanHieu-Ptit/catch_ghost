import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const requireClient = createRequire(new URL('../apps/client/package.json', import.meta.url));
const { GLTFLoader } = await import(requireClient.resolve('three/addons/loaders/GLTFLoader.js'));
const { AnimationMixer, Vector3, Box3 } = await import(
  requireClient.resolve('three').replace('/build/three.cjs', '/build/three.module.js')
);
async function load(name) {
  const bytes = await readFile(
    new URL('../apps/client/public/assets/models/nightshift/' + name + '.glb', import.meta.url),
  );
  return new GLTFLoader().parseAsync(
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
    '',
  );
}
function vertices(scene) {
  let count = 0;
  scene.updateMatrixWorld(true);
  scene.traverse((object) => {
    for (const value of object.matrixWorld.elements)
      assert.ok(Number.isFinite(value), object.name + ': finite world transform');
    if (!object.isMesh) return;
    const positions = object.geometry.getAttribute('position');
    count += positions.count;
    for (const value of positions.array) assert.ok(Number.isFinite(value));
  });
  return count;
}
test('shipped investigator GLB binds a normalized skin and actually moves vertices during animation', async () => {
  const model = await load('mai-khue');
  let skin;
  model.scene.traverse((object) => {
    if (object.isSkinnedMesh) skin = object;
  });
  assert.ok(skin);
  assert.ok(skin.skeleton.bones.length >= 11);
  assert.equal(model.animations.length, 12);
  assert.ok(model.scene.getObjectByName('mouth'));
  const weights = skin.geometry.getAttribute('skinWeight'),
    indices = skin.geometry.getAttribute('skinIndex');
  for (let i = 0; i < weights.count; i++)
    assert.ok(
      Math.abs(weights.getX(i) + weights.getY(i) + weights.getZ(i) + weights.getW(i) - 1) < 0.00001,
    );
  const leg = skin.skeleton.bones.findIndex((b) => b.name === 'leftLeg');
  let sample = -1;
  for (let i = 0; i < indices.count; i++)
    if (indices.getX(i) === leg) {
      sample = i;
      break;
    }
  assert.ok(sample >= 0);
  const before = skin.getVertexPosition(sample, new Vector3()).clone();
  const mixer = new AnimationMixer(model.scene);
  mixer.clipAction(model.animations.find((clip) => clip.name === 'Walking')).play();
  mixer.update(0.1);
  model.scene.updateMatrixWorld(true);
  const after = skin.getVertexPosition(sample, new Vector3());
  assert.ok(
    before.distanceTo(after) > 0.02,
    'animation must deform the skin, not just provide named clips',
  );
  mixer.stopAllAction();
  mixer.uncacheRoot(model.scene);
});
test('both LODs parse, retain animation and reduce vertex counts without changing fixture bounds', async () => {
  for (const name of ['mai-khue', 'ma-chuong', 'ticket-cabinet']) {
    const high = await load(name),
      low = await load(name + '-low');
    assert.ok(vertices(low.scene) < vertices(high.scene), name + ' must have a real low LOD');
    assert.equal(low.animations.length, high.animations.length);
    if (name === 'ticket-cabinet')
      for (const model of [high, low]) {
        const size = new Box3().setFromObject(model.scene).getSize(new Vector3());
        assert.ok(
          size.x <= 3.601 && size.y <= 2.101 && size.z <= 1.101,
          'cabinet must fit the existing solid shelf',
        );
      }
  }
});
