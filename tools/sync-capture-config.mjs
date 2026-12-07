import { readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { isDeepStrictEqual } from 'node:util';
import { captureTuningSchema } from '../packages/content/dist/capture.js';
const require = createRequire(new URL('../packages/content/package.json', import.meta.url));
const { z } = require('zod');
const catalog = JSON.parse(
  await readFile(new URL('../packages/content/src/capture.default.json', import.meta.url), 'utf8'),
);
captureTuningSchema.parse(catalog);
const outputs = [
  ['../docs/design/config/capture.default.json', catalog],
  ['../docs/design/config/capture.schema.json', z.toJSONSchema(captureTuningSchema)],
];
for (const [path, data] of outputs) {
  const url = new URL(path, import.meta.url);
  if (process.argv.includes('--check')) {
    if (!isDeepStrictEqual(JSON.parse(await readFile(url, 'utf8')), data))
      throw new Error(`Capture design config is stale: ${path}`);
  } else await writeFile(url, JSON.stringify(data, null, 2) + '\n');
}
console.log(
  process.argv.includes('--check')
    ? 'Capture runtime/design config matches.'
    : 'Capture design baseline/schema synchronized.',
);
