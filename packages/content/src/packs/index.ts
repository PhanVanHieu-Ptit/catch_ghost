import pack01 from './pack-01-station-zero.json' with { type: 'json' };
import pack02 from './pack-02-unnamed-school.json' with { type: 'json' };
import pack03 from './pack-03-endless-market.json' with { type: 'json' };
import pack04 from './pack-04-floor-thirteen.json' with { type: 'json' };
import pack05 from './pack-05-dry-puppet-theatre.json' with { type: 'json' };
import pack06 from './pack-06-fog-village.json' with { type: 'json' };
import assets from './assets.json' with { type: 'json' };
import { loadContentPacks, loadPackAssets } from './loader.js';
import { expansionRuntimeBindings } from './bindings.js';
export * from './loader.js';
export * from './schema.js';
export { expansionRuntimeBindings } from './bindings.js';
export const expansionAssets = loadPackAssets(assets);
export const expansionPacks = loadContentPacks(
  [pack01, pack02, pack03, pack04, pack05, pack06],
  assets,
  expansionRuntimeBindings,
  true,
);
export const expansionMapKits = expansionPacks.flatMap((p) => p.maps.map((m) => m.kit));
