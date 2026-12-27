import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';

test('2D runtime art has intact PNG bytes, atlas dimensions, alpha and retained provenance', async () => {
  const root = new URL('../', import.meta.url);
  const manifest = JSON.parse(await readFile(new URL('assets/licenses.json', root), 'utf8'));
  const record = manifest.assets.find((asset) => asset.id === 'dh-mini2d-001');
  assert.ok(record?.creator && record?.license && record?.licenseEvidence);
  for (const [name, width, height, color] of [
    ['station', 1585, 992, 2],
    ['mai-khue', 1536, 1024, 6],
    ['spirits-relics', 1254, 1254, 6],
  ]) {
    const path = `apps/client/public/assets/mini2d/${name}.png`;
    const bytes = await readFile(new URL(path, root));
    assert.deepEqual(bytes.subarray(0, 8), Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
    assert.equal(bytes.readUInt32BE(16), width);
    assert.equal(bytes.readUInt32BE(20), height);
    assert.equal(bytes[24], 8);
    assert.equal(bytes[25], color);
    assert.ok(bytes.length < 3_000_000);
    assert.equal(createHash('sha256').update(bytes).digest('hex'), record.checksums[path]);
  }
  for (const path of record.paths) assert.ok((await readFile(new URL(path, root))).length > 0);
  assert.match(
    await readFile(new URL('docs/ORIGINALITY.md', root), 'utf8'),
    /## Mini-game 2D — DH-ART-MINI2D-001/,
  );
});
