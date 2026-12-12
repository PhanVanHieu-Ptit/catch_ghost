import { readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { isDeepStrictEqual } from 'node:util';
import { multiplayerTuningSchema } from '../packages/content/dist/multiplayer.js';
const require = createRequire(new URL('../packages/content/package.json', import.meta.url));
const { z } = require('zod');
const tuning = multiplayerTuningSchema.parse(
  JSON.parse(
    await readFile(
      new URL('../packages/content/src/multiplayer.default.json', import.meta.url),
      'utf8',
    ),
  ),
);
const root = new URL('../docs/design/config/', import.meta.url);
const balance = JSON.parse(await readFile(new URL('balance.default.json', root), 'utf8'));
const schema = JSON.parse(await readFile(new URL('balance.schema.json', root), 'utf8'));
const content = JSON.parse(await readFile(new URL('content.catalog.json', root), 'utf8'));
balance.multiplayerRuntime = tuning;
schema.properties.multiplayerRuntime = { $ref: 'multiplayer.schema.json' };
content.multiplayerRuntime = {
  status: 'implemented-chamber-cooperative-gameplay',
  source: '../../../packages/content/src/multiplayer.default.json',
  contract: '../../MULTIPLAYER_SYSTEM.md',
  legacy:
    'Single-process authoritative chamber movement, mission board, AI, delta/interest replication, team communications, pair carrying and cooperative abilities. Station Zero/Rapier world, Redis directory and durable room settlement remain separate.',
};
for (const [name, value] of [
  ['multiplayer.default.json', tuning],
  ['multiplayer.schema.json', z.toJSONSchema(multiplayerTuningSchema)],
  ['balance.default.json', balance],
  ['balance.schema.json', schema],
  ['content.catalog.json', content],
]) {
  const file = new URL(name, root);
  let previous;
  try {
    previous = JSON.parse(await readFile(file, 'utf8'));
  } catch {
    /* First generation. */
  }
  if (!isDeepStrictEqual(previous, value)) {
    if (process.argv.includes('--check')) throw new Error(`Multiplayer config stale: ${name}`);
    await writeFile(file, JSON.stringify(value, null, 2) + '\n');
  }
}
console.log('Multiplayer runtime/design config matches.');
