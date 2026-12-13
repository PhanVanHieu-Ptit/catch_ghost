import { writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { contentPackSchema } from '../packages/content/dist/packs/schema.js';
const require = createRequire(new URL('../packages/content/package.json', import.meta.url));
const { z } = require('zod');
await writeFile(
  new URL('../docs/design/config/content-pack.schema.json', import.meta.url),
  JSON.stringify(z.toJSONSchema(contentPackSchema), null, 2) + '\n',
);
console.log('Content pack schema snapshot synchronized.');
