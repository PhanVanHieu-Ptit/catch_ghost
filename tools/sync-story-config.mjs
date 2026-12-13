import { readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { isDeepStrictEqual } from 'node:util';
import { storyCatalogSchema, storySaveSchema } from '../packages/content/dist/story.js';
const require = createRequire(new URL('../packages/content/package.json', import.meta.url));
const { z } = require('zod');
const catalog = storyCatalogSchema.parse(
  JSON.parse(
    await readFile(new URL('../packages/content/src/story.default.json', import.meta.url), 'utf8'),
  ),
);
const root = new URL('../docs/design/config/', import.meta.url);
for (const [name, data] of [
  ['story.default.json', catalog],
  ['story.schema.json', z.toJSONSchema(storyCatalogSchema)],
  ['story-save.schema.json', z.toJSONSchema(storySaveSchema)],
]) {
  const url = new URL(name, root);
  let existing = null;
  try {
    existing = JSON.parse(await readFile(url, 'utf8'));
  } catch {
    /* New schema. */
  }
  if (!isDeepStrictEqual(existing, data)) {
    if (process.argv.includes('--check')) throw new Error(`Story config is stale: ${name}`);
    await writeFile(url, JSON.stringify(data, null, 2) + '\n');
  }
}
console.log('Story and game mode runtime/design config matches.');
