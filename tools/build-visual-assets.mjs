import { createRequire } from 'node:module';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
const requireClient = createRequire(new URL('../apps/client/package.json', import.meta.url));
const { BoxGeometry, CylinderGeometry, Matrix4 } = await import(
  requireClient.resolve('three').replace('/build/three.cjs', '/build/three.module.js')
);
const root = new URL('../apps/client/public/assets/', import.meta.url);
const check = process.argv.includes('--check');
async function emit(relative, data) {
  const file = new URL(relative, root),
    bytes = Buffer.from(data);
  if (check) {
    const actual = await readFile(file);
    if (!actual.equals(bytes)) throw new Error(`Stale visual asset: ${relative}`);
  } else {
    await mkdir(new URL('.', file), { recursive: true });
    await writeFile(file, bytes);
  }
}
function lantern(segments) {
  const parts = [];
  function part(geometry, position, color) {
    geometry.applyMatrix4(new Matrix4().makeTranslation(...position));
    const positions = geometry.getAttribute('position'),
      normals = geometry.getAttribute('normal'),
      indices = geometry.index;
    const verts = [],
      ns = [],
      colors = [];
    for (let i = 0; i < (indices?.count ?? positions.count); i++) {
      const index = indices ? indices.getX(i) : i;
      const n = [normals.getX(index), normals.getY(index), normals.getZ(index)];
      verts.push(positions.getX(index), positions.getY(index), positions.getZ(index));
      ns.push(...n);
      // Deterministic static directional + ambient irradiance bake, linear vertex colors.
      const light = 0.48 + Math.max(0, n[0] * 0.3 + n[1] * 0.8 + n[2] * 0.3) * 0.52;
      colors.push(...color.map((c) => c * light));
    }
    geometry.dispose();
    parts.push({ verts, ns, colors });
  }
  part(new CylinderGeometry(0.19, 0.24, 0.52, segments), [0, 0, 0], [0.6, 0.43, 0.2]);
  for (const y of [-0.3, 0.3])
    part(new CylinderGeometry(0.28, 0.28, 0.08, segments), [0, y, 0], [0.08, 0.17, 0.19]);
  for (const x of [-0.23, 0.23])
    part(new BoxGeometry(0.035, 0.56, 0.035), [x, 0, -0.08], [0.08, 0.17, 0.19]);
  part(new BoxGeometry(0.27, 0.035, 0.04), [0, 0.43, 0], [0.3, 0.35, 0.3]);
  const positions = parts.flatMap((p) => p.verts),
    normals = parts.flatMap((p) => p.ns),
    colors = parts.flatMap((p) => p.colors);
  const arrays = [positions, normals, colors].map((a) => new Float32Array(a));
  const binary = Buffer.concat(arrays.map((a) => Buffer.from(a.buffer)));
  const count = positions.length / 3;
  const min = [0, 1, 2].map((axis) => Math.min(...positions.filter((_, i) => i % 3 === axis)));
  const max = [0, 1, 2].map((axis) => Math.max(...positions.filter((_, i) => i % 3 === axis)));
  const gltf = {
    asset: { version: '2.0', generator: 'DA HANH original procedural lantern v1' },
    extensionsUsed: ['KHR_materials_unlit'],
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [
      {
        mesh: 0,
        name: 'ShiftLantern',
        extras: { provenance: 'dh-visual-kit-001', bakedLighting: 'static-vertex-irradiance' },
      },
    ],
    meshes: [{ primitives: [{ attributes: { POSITION: 0, NORMAL: 1, COLOR_0: 2 }, material: 0 }] }],
    materials: [
      {
        name: 'Baked matte metal',
        extensions: { KHR_materials_unlit: {} },
        pbrMetallicRoughness: {
          baseColorFactor: [1, 1, 1, 1],
          metallicFactor: 0,
          roughnessFactor: 1,
        },
      },
    ],
    buffers: [{ byteLength: binary.length }],
    bufferViews: arrays.map((a, i) => ({
      buffer: 0,
      byteOffset: i * a.byteLength,
      byteLength: a.byteLength,
      target: 34962,
    })),
    accessors: arrays.map((_, i) => ({
      bufferView: i,
      componentType: 5126,
      count,
      type: 'VEC3',
      ...(i === 0 ? { min, max } : {}),
    })),
  };
  return { gltf, binary };
}
const high = lantern(8);
const json = Buffer.from(JSON.stringify(high.gltf));
const jsonPadded = Buffer.alloc(Math.ceil(json.length / 4) * 4, 0x20);
json.copy(jsonPadded);
const header = Buffer.alloc(20);
header.writeUInt32LE(0x46546c67, 0);
header.writeUInt32LE(2, 4);
header.writeUInt32LE(28 + jsonPadded.length + high.binary.length, 8);
header.writeUInt32LE(jsonPadded.length, 12);
header.writeUInt32LE(0x4e4f534a, 16);
const binHeader = Buffer.alloc(8);
binHeader.writeUInt32LE(high.binary.length, 0);
binHeader.writeUInt32LE(0x004e4942, 4);
await emit('models/shift-lantern.glb', Buffer.concat([header, jsonPadded, binHeader, high.binary]));
const low = lantern(4);
low.gltf.buffers[0].uri = 'shift-lantern-low.bin';
await emit('models/shift-lantern-low.gltf', JSON.stringify(low.gltf));
await emit('models/shift-lantern-low.bin', low.binary);
const threeRoot = path.dirname(path.dirname(requireClient.resolve('three')));
for (const file of ['basis_transcoder.js', 'basis_transcoder.wasm']) {
  const source = path.join(threeRoot, 'examples/jsm/libs/basis', file);
  const data = await readFile(source);
  await emit(`decoders/basis/${file}`, data);
}
await emit(
  'decoders/basis/README.md',
  await readFile(path.join(threeRoot, 'examples/jsm/libs/basis/README.md')),
);
{
  const license = await readFile(
    path.join(path.dirname(path.dirname(requireClient.resolve('typescript'))), 'LICENSE.txt'),
    'utf8',
  );
  await emit(
    'decoders/basis/LICENSE',
    license.slice(
      0,
      license.indexOf('END OF TERMS AND CONDITIONS') + 'END OF TERMS AND CONDITIONS'.length,
    ) + '\n',
  );
}
console.log(`Visual GLB/glTF, LOD and local Basis decoders ${check ? 'verified' : 'generated'}.`);

const manifestBytes = await readFile(new URL('../assets/licenses.json', import.meta.url));
await emit('manifest.json', manifestBytes);
const manifest = JSON.parse(manifestBytes);
await emit(
  'credits.txt',
  manifest.assets
    .map((asset) =>
      [asset.title, asset.creator, asset.license, asset.source, asset.status, asset.attribution]
        .filter(Boolean)
        .join('\n'),
    )
    .join('\n\n') + '\n',
);
