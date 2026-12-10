import { readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { isDeepStrictEqual } from 'node:util';
import {
  economyCatalog,
  economyCatalogSchema,
  saveGameSchema,
} from '../packages/content/dist/economy.js';
const require = createRequire(new URL('../packages/content/package.json', import.meta.url));
const { z } = require('zod');
const root = new URL('../docs/design/config/', import.meta.url);
const content = JSON.parse(await readFile(new URL('content.catalog.json', root), 'utf8'));
content.economyRuntime = {
  status: 'implemented-solo-indexeddb-optional-postgresql',
  source: '../../../packages/content/src/economy.default.json',
  contract: '../../ECONOMY_PERSISTENCE_SYSTEM.md',
  scope:
    'Supply wallet, deterministic crafting, collection cabinet; legacy base and character budgets remain independent. DATABASE_URL enables server-owned guest economy accounts.',
};
for (const [name, data] of [
  ['economy.default.json', economyCatalog],
  ['economy.schema.json', z.toJSONSchema(economyCatalogSchema)],
  ['save-game.schema.json', z.toJSONSchema(saveGameSchema)],
  ['content.catalog.json', content],
]) {
  const url = new URL(name, root);
  let existing = null;
  try {
    existing = JSON.parse(await readFile(url, 'utf8'));
  } catch {
    /* New artifact. */
  }
  if (!isDeepStrictEqual(existing, data)) {
    if (process.argv.includes('--check')) throw new Error(`Economy config is stale: ${name}`);
    await writeFile(url, JSON.stringify(data, null, 2) + '\n');
  }
}
console.log('Economy runtime/design config matches.');
