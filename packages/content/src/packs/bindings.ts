import { stationZeroKit } from '../maps.js';
import { ghostCatalog } from '../ghosts.js';
import { artifactCatalog } from '../artifacts.js';
import { inventoryCatalog } from '../inventory.js';
import { characterCatalog } from '../characters.js';
import { missionCatalog } from '../missions.js';
import { baseCatalog } from '../base.js';
import type { ContentBindings } from './loader.js';
export const expansionRuntimeBindings: ContentBindings = {
  maps: [stationZeroKit.id],
  ghosts: ghostCatalog.ghosts.map((e) => e.id),
  artifacts: artifactCatalog.artifacts.map((e) => e.id),
  equipment: inventoryCatalog.items.map((e) => e.id),
  roles: characterCatalog.roles.map((e) => e.id),
  missions: missionCatalog.missions.map((e) => e.id),
  events: [],
  decorations: baseCatalog.decorations.map((e) => e.id),
};
