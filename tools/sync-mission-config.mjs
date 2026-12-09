import { readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { isDeepStrictEqual } from 'node:util';
import { missionCatalogSchema } from '../packages/content/dist/missions.js';
const require = createRequire(new URL('../packages/content/package.json', import.meta.url));
const { z } = require('zod');
const catalog = missionCatalogSchema.parse(
  JSON.parse(
    await readFile(
      new URL('../packages/content/src/missions.default.json', import.meta.url),
      'utf8',
    ),
  ),
);
const root = new URL('../docs/design/config/', import.meta.url);
const balance = JSON.parse(await readFile(new URL('balance.default.json', root), 'utf8'));
const schema = JSON.parse(await readFile(new URL('balance.schema.json', root), 'utf8'));
const content = JSON.parse(await readFile(new URL('content.catalog.json', root), 'utf8'));
balance.missionsRuntime = catalog;
schema.properties.missionsRuntime = { $ref: 'missions.schema.json' };
content.missionsRuntime = {
  status: 'implemented-operations-board',
  source: '../../../packages/content/src/missions.default.json',
  contract: '../../MISSION_SYSTEM.md',
  legacy:
    'Proposal missions/extraction/economy remain archived; this board snapshots its own rules. Not a 3D world or durable account service.',
};
for (const [name, data] of [
  ['missions.default.json', catalog],
  ['missions.schema.json', z.toJSONSchema(missionCatalogSchema)],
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
    if (process.argv.includes('--check')) throw new Error(`Mission config is stale: ${name}`);
    await writeFile(url, JSON.stringify(data, null, 2) + '\n');
  }
}
console.log('Mission runtime/design config matches.');
