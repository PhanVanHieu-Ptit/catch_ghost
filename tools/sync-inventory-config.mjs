import { readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { isDeepStrictEqual } from 'node:util';
import { inventoryCatalogSchema } from '../packages/content/dist/inventory.js';
const require = createRequire(new URL('../packages/content/package.json', import.meta.url));
const { z } = require('zod');
const catalog = JSON.parse(
  await readFile(
    new URL('../packages/content/src/inventory.default.json', import.meta.url),
    'utf8',
  ),
);
inventoryCatalogSchema.parse(catalog);
const root = new URL('../docs/design/config/', import.meta.url);
const balance = JSON.parse(await readFile(new URL('balance.default.json', root), 'utf8'));
const balanceSchema = JSON.parse(await readFile(new URL('balance.schema.json', root), 'utf8'));
const content = JSON.parse(await readFile(new URL('content.catalog.json', root), 'utf8'));
balance.inventory = catalog;
balanceSchema.properties.inventory = { $ref: 'inventory.schema.json' };
content.inventoryRuntime = {
  status: 'implemented-independent-workbench',
  source: '../../../packages/content/src/inventory.default.json',
  contract: '../../INVENTORY_SYSTEM.md',
  legacyEquipment:
    'The equipment section above is archived proposal content; it is not runtime inventory tuning.',
};
for (const [name, data] of [
  ['inventory.default.json', catalog],
  ['inventory.schema.json', z.toJSONSchema(inventoryCatalogSchema)],
  ['balance.default.json', balance],
  ['balance.schema.json', balanceSchema],
  ['content.catalog.json', content],
]) {
  const url = new URL(name, root);
  if (process.argv.includes('--check')) {
    if (!isDeepStrictEqual(JSON.parse(await readFile(url, 'utf8')), data))
      throw new Error(`Inventory config is stale: ${name}`);
  } else {
    let existing = null;
    try {
      existing = JSON.parse(await readFile(url, 'utf8'));
    } catch {
      /* New generated file. */
    }
    if (!isDeepStrictEqual(existing, data))
      await writeFile(url, JSON.stringify(data, null, 2) + '\n');
  }
}
console.log(
  process.argv.includes('--check')
    ? 'Inventory runtime/design config matches.'
    : 'Inventory baseline/schema synchronized.',
);
