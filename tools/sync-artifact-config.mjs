import { readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { isDeepStrictEqual } from 'node:util';
import { artifactCatalogSchema } from '../packages/content/dist/artifacts.js';

const require = createRequire(new URL('../packages/content/package.json', import.meta.url));
const { z } = require('zod');
const catalog = JSON.parse(
  await readFile(
    new URL('../packages/content/src/artifacts.default.json', import.meta.url),
    'utf8',
  ),
);
artifactCatalogSchema.parse(catalog);
const outputs = [
  ['../docs/design/config/artifacts.default.json', catalog],
  ['../docs/design/config/artifacts.schema.json', z.toJSONSchema(artifactCatalogSchema)],
];
for (const [path, data] of outputs) {
  const url = new URL(path, import.meta.url);
  if (process.argv.includes('--check')) {
    const actual = JSON.parse(await readFile(url, 'utf8'));
    if (!isDeepStrictEqual(actual, data))
      throw new Error(`Artifact design config is stale: ${path}`);
  } else await writeFile(url, JSON.stringify(data, null, 2) + '\n');
}
console.log(
  process.argv.includes('--check')
    ? 'Artifact runtime/design config matches.'
    : 'Artifact design baseline/schema synchronized.',
);
