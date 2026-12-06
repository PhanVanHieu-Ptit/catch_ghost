import { readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { isDeepStrictEqual } from 'node:util';
import { ghostCatalogSchema } from '../packages/content/dist/ghosts.js';
const require = createRequire(new URL('../packages/content/package.json', import.meta.url));
const { z } = require('zod');
const catalog = JSON.parse(
  await readFile(new URL('../packages/content/src/ghosts.default.json', import.meta.url), 'utf8'),
);
ghostCatalogSchema.parse(catalog);
const outputs = [
  ['../docs/design/config/ghosts.default.json', catalog],
  ['../docs/design/config/ghosts.schema.json', z.toJSONSchema(ghostCatalogSchema)],
];
for (const [path, data] of outputs) {
  const url = new URL(path, import.meta.url);
  if (process.argv.includes('--check')) {
    if (!isDeepStrictEqual(JSON.parse(await readFile(url, 'utf8')), data))
      throw new Error(`Ghost design config is stale: ${path}`);
  } else await writeFile(url, JSON.stringify(data, null, 2) + '\n');
}
console.log(
  process.argv.includes('--check')
    ? 'Ghost runtime/design config matches.'
    : 'Ghost design baseline/schema synchronized.',
);
