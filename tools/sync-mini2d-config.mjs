import { readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { isDeepStrictEqual } from 'node:util';
import { mini2dConfigSchema } from '../packages/content/dist/mini2d.js';
import {
  mini2dStory,
  mini2dStorySchema,
  mini2dStorySaveSchema,
} from '../packages/content/dist/mini2d-story.js';
const require = createRequire(new URL('../packages/content/package.json', import.meta.url));
const { z } = require('zod');
const config = mini2dConfigSchema.parse(
  JSON.parse(
    await readFile(new URL('../packages/content/src/mini2d.default.json', import.meta.url), 'utf8'),
  ),
);
for (const [name, value] of [
  ['mini2d.default.json', config],
  ['mini2d.schema.json', z.toJSONSchema(mini2dConfigSchema)],
  ['mini2d-story.default.json', mini2dStory],
  ['mini2d-story.schema.json', z.toJSONSchema(mini2dStorySchema)],
  ['mini2d-story-save.schema.json', z.toJSONSchema(mini2dStorySaveSchema)],
]) {
  const url = new URL('../docs/design/config/' + name, import.meta.url);
  let old = null;
  try {
    old = JSON.parse(await readFile(url, 'utf8'));
  } catch {
    /* First snapshot. */
  }
  if (!isDeepStrictEqual(old, value)) {
    if (process.argv.includes('--check')) throw new Error('Stale 2D mini-game config: ' + name);
    await writeFile(url, JSON.stringify(value, null, 2) + '\n');
  }
}
console.log('2D mini-game runtime, design config and schema match.');
