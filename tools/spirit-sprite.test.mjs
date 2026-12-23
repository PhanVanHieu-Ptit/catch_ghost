import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';

test('the shipped RGBA spirit atlas has local provenance, intact bytes and a bounded size', async () => {
  const root = new URL('../', import.meta.url);
  const manifest = JSON.parse(await readFile(new URL('assets/licenses.json', root), 'utf8'));
  const record = manifest.assets.find((asset) => asset.id === 'dh-spirit-sprite-001');
  assert.ok(record?.creator && record?.license && record?.licenseEvidence);
  const bytes = await readFile(
    new URL('apps/client/public/assets/spirits/archive-keeper-v1.png', root),
  );
  assert.deepEqual(bytes.subarray(0, 8), Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  assert.equal(bytes.readUInt32BE(16), 1254);
  assert.equal(bytes.readUInt32BE(20), 1254);
  assert.equal(bytes[24], 8);
  assert.equal(bytes[25], 6); // 8-bit RGBA. Browser test also decodes real alpha for all four cells.
  assert.ok(bytes.length < 1_500_000);
  assert.equal(createHash('sha256').update(bytes).digest('hex'), record.sha256);
  for (const path of record.paths) assert.ok((await readFile(new URL(path, root))).length > 0);
  const [source, anchor] = record.source.split('#');
  assert.equal(anchor, 'animated-2d-spirit--dh-art-sprite-001');
  assert.match(
    await readFile(new URL(source, root), 'utf8'),
    /## Animated 2D spirit — DH-ART-SPRITE-001/,
  );
});
