import { readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { isDeepStrictEqual } from 'node:util';
import { anomalyTuningSchema, anomalySiteSchema } from '../packages/content/dist/anomaly.js';
const require = createRequire(new URL('../packages/content/package.json', import.meta.url));
const { z } = require('zod');
const balanceUrl = new URL('../docs/design/config/balance.default.json', import.meta.url);
const balanceSchemaUrl = new URL('../docs/design/config/balance.schema.json', import.meta.url);
const balance = JSON.parse(await readFile(balanceUrl, 'utf8'));
const balanceSchema = JSON.parse(await readFile(balanceSchemaUrl, 'utf8'));
for (const [name, schema] of [
  ['anomaly', anomalyTuningSchema],
  ['anomaly-site', anomalySiteSchema],
]) {
  const catalog = JSON.parse(
    await readFile(
      new URL(`../packages/content/src/${name}.default.json`, import.meta.url),
      'utf8',
    ),
  );
  schema.parse(catalog);
  if (name === 'anomaly') {
    if (process.argv.includes('--check')) {
      if (
        !isDeepStrictEqual(balance.anomaly, catalog) ||
        !isDeepStrictEqual(balanceSchema.properties.anomaly, { $ref: 'anomaly.schema.json' })
      )
        throw new Error('Aggregate anomaly design config/schema is stale');
    } else {
      balance.anomaly = catalog;
      balanceSchema.properties.anomaly = { $ref: 'anomaly.schema.json' };
      await writeFile(balanceUrl, JSON.stringify(balance, null, 2) + '\n');
      await writeFile(balanceSchemaUrl, JSON.stringify(balanceSchema, null, 2) + '\n');
    }
  }
  for (const [path, data] of [
    [`${name}.default.json`, catalog],
    [`${name}.schema.json`, z.toJSONSchema(schema)],
  ]) {
    const url = new URL(`../docs/design/config/${path}`, import.meta.url);
    if (process.argv.includes('--check')) {
      if (!isDeepStrictEqual(JSON.parse(await readFile(url, 'utf8')), data))
        throw new Error(`Anomaly design config is stale: ${path}`);
    } else await writeFile(url, JSON.stringify(data, null, 2) + '\n');
  }
}
console.log(
  process.argv.includes('--check')
    ? 'Anomaly runtime/design config matches.'
    : 'Anomaly design baseline/schema synchronized.',
);
