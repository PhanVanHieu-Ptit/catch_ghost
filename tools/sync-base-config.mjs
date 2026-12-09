import { readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { isDeepStrictEqual } from 'node:util';
import { baseCatalogSchema } from '../packages/content/dist/base.js';
const require = createRequire(new URL('../packages/content/package.json', import.meta.url));
const { z } = require('zod');
const catalog = baseCatalogSchema.parse(
  JSON.parse(
    await readFile(new URL('../packages/content/src/base.default.json', import.meta.url), 'utf8'),
  ),
);
const root = new URL('../docs/design/config/', import.meta.url);
const balance = JSON.parse(await readFile(new URL('balance.default.json', root), 'utf8'));
const schema = JSON.parse(await readFile(new URL('balance.schema.json', root), 'utf8'));
const content = JSON.parse(await readFile(new URL('content.catalog.json', root), 'utf8'));
balance.baseRuntime = catalog;
schema.properties.baseRuntime = { $ref: 'base.schema.json' };
content.baseRuntime = {
  status: 'implemented-solo-base',
  source: '../../../packages/content/src/base.default.json',
  contract: '../../BASE_HUB_SYSTEM.md',
  legacy:
    'Eight-area solo 3D hub with local persistence and real mission-room invitations. Base budget and storage are separate from character wallet and mission loadout; no shared online base or account database.',
};
for (const [name, data] of [
  ['base.default.json', catalog],
  ['base.schema.json', z.toJSONSchema(baseCatalogSchema)],
  ['balance.default.json', balance],
  ['balance.schema.json', schema],
  ['content.catalog.json', content],
]) {
  const url = new URL(name, root);
  let existing = null;
  try {
    existing = JSON.parse(await readFile(url, 'utf8'));
  } catch {
    /* New schema. */
  }
  if (!isDeepStrictEqual(existing, data)) {
    if (process.argv.includes('--check')) throw new Error(`Base config is stale: ${name}`);
    await writeFile(url, JSON.stringify(data, null, 2) + '\n');
  }
}
console.log('Base runtime/design config matches.');
