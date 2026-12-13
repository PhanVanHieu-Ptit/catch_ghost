import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { isDeepStrictEqual } from 'node:util';
import { contentPackSchema } from '../packages/content/dist/packs/schema.js';
import {
  loadContentPacks,
  contentCounts,
  contentTargets,
} from '../packages/content/dist/packs/loader.js';
import { expansionRuntimeBindings } from '../packages/content/dist/packs/bindings.js';
import { generateMap, MapValidator } from '../packages/game-core/dist/index.js';
import { checkContentAssets } from './check-content-assets.mjs';
const require = createRequire(new URL('../packages/content/package.json', import.meta.url));
const { z } = require('zod');
const root = new URL('../', import.meta.url);
const source = 'packages/content/src/packs/';
const read = async (p) => JSON.parse(await readFile(new URL(p, root), 'utf8'));
try {
  const manifest = await read(source + 'manifest.json');
  if (
    manifest.schemaVersion !== 1 ||
    !Array.isArray(manifest.packIds) ||
    !Array.isArray(manifest.packFiles) ||
    manifest.packIds.length !== manifest.packFiles.length ||
    manifest.packFiles.some(
      (file, i) =>
        file !== `${manifest.packIds[i]}.json` || !/^pack-\d{2}-[a-z-]+\.json$/.test(file),
    )
  )
    throw new Error('Invalid pack manifest');
  const until = process.argv.indexOf('--through');
  const selected =
    until < 0 ? manifest.packFiles.length : manifest.packIds.indexOf(process.argv[until + 1]) + 1;
  if (!selected) throw new Error('Unknown --through pack ID');
  const files = manifest.packFiles.slice(0, selected);
  const assets = await read(source + 'assets.json');
  const packs = loadContentPacks(
    await Promise.all(files.map((p) => read(source + p))),
    assets,
    expansionRuntimeBindings,
    process.argv.includes('--complete'),
  );
  if (packs.some((p, i) => p.id !== manifest.packIds[i]))
    throw new Error('Pack identity differs from manifest');
  const licenses = await read('assets/licenses.json');
  const errors = await checkContentAssets(fileURLToPath(root), assets, licenses, [
    source + 'assets.json',
    ...files.map((p) => source + p),
  ]);
  if (errors.length) throw new Error(errors.join('\n'));
  for (const pack of packs) {
    for (const map of pack.maps)
      for (let seed = 0; seed < 8; seed++) {
        const generated = generateMap(map.kit, `content-gate-${seed}`);
        const report = new MapValidator(map.kit).validate(generated);
        if (!report.valid) throw new Error(`${map.id}: ${JSON.stringify(report.issues)}`);
      }
    console.log(
      `PASS ${pack.id} ${pack.version} — references, rules, assets, eight generated layouts`,
    );
  }
  if (process.argv.includes('--schema')) {
    const snapshot = await read('docs/design/config/content-pack.schema.json');
    if (!isDeepStrictEqual(snapshot, z.toJSONSchema(contentPackSchema)))
      throw new Error('Expansion schema snapshot is stale');
  }
  console.log(
    JSON.stringify(
      {
        counts: contentCounts(packs),
        targets: contentTargets,
        readiness: 'headless simulation + map blockout; not mission-world integration',
      },
      null,
      2,
    ),
  );
} catch (error) {
  console.error(error instanceof Error ? error.message : 'Content validation failed');
  process.exitCode = 1;
}
