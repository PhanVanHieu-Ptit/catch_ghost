import { readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { isDeepStrictEqual } from 'node:util';
import { liteConfigSchema } from '../packages/content/dist/lite.js';
const require = createRequire(new URL('../packages/content/package.json', import.meta.url));
const { z } = require('zod');
const config = liteConfigSchema.parse(
  JSON.parse(
    await readFile(new URL('../packages/content/src/lite.default.json', import.meta.url), 'utf8'),
  ),
);
for (const [name, value] of [
  ['lite.default.json', config],
  ['lite.schema.json', z.toJSONSchema(liteConfigSchema)],
]) {
  const url = new URL(`../docs/design/config/${name}`, import.meta.url);
  let old = null;
  try {
    old = JSON.parse(await readFile(url, 'utf8'));
  } catch {
    /* First generated snapshot. */
  }
  if (!isDeepStrictEqual(old, value)) {
    if (process.argv.includes('--check')) throw new Error(`Lite config is stale: ${name}`);
    await writeFile(url, JSON.stringify(value, null, 2) + '\n');
  }
}
console.log('Lite runtime/design config matches.');
