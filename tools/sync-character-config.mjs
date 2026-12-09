import { readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { isDeepStrictEqual } from 'node:util';
import { characterCatalogSchema } from '../packages/content/dist/characters.js';
const require = createRequire(new URL('../packages/content/package.json', import.meta.url));
const { z } = require('zod');
const catalog = characterCatalogSchema.parse(
  JSON.parse(
    await readFile(
      new URL('../packages/content/src/characters.default.json', import.meta.url),
      'utf8',
    ),
  ),
);
const root = new URL('../docs/design/config/', import.meta.url);
const balance = JSON.parse(await readFile(new URL('balance.default.json', root), 'utf8'));
const schema = JSON.parse(await readFile(new URL('balance.schema.json', root), 'utf8'));
const content = JSON.parse(await readFile(new URL('content.catalog.json', root), 'utf8'));
balance.charactersRuntime = catalog;
schema.properties.charactersRuntime = { $ref: 'characters.schema.json' };
content.charactersRuntime = {
  status: 'implemented-mission-characters',
  source: '../../../packages/content/src/characters.default.json',
  contract: '../../CHARACTER_PROGRESSION_SYSTEM.md',
  legacy:
    'The professions/upgrades proposal is archived. Runtime uses four requested roles, local solo save and room-session online profiles. No account database or 3D mission integration.',
};
for (const [name, data] of [
  ['characters.default.json', catalog],
  ['characters.schema.json', z.toJSONSchema(characterCatalogSchema)],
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
    if (process.argv.includes('--check')) throw new Error(`Character config is stale: ${name}`);
    await writeFile(url, JSON.stringify(data, null, 2) + '\n');
  }
}
console.log('Character runtime/design config matches.');
