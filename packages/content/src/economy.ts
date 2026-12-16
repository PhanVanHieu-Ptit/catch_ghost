import { z } from 'zod';
import type { EconomyCatalog, SaveGame } from '@da-hanh/shared';
import defaults from './economy.default.json' with { type: 'json' };

const amount = z.number().int().min(0).max(defaults.maxBalance);
const id = z
  .string()
  .min(1)
  .max(200)
  .regex(/^[a-zA-Z0-9_.:-]+$/);
export const resourceAmountsSchema = z.strictObject({
  credits: amount,
  research: amount,
  fragments: amount,
  materials: amount,
});
const uniqueIds = z.array(id).refine((a) => new Set(a).size === a.length, 'Duplicate IDs');
const reward = z.strictObject({
  missionId: id,
  playerId: id,
  credits: amount,
  research: amount,
  breakdown: z.strictObject({
    artifacts: amount,
    spirits: amount,
    objectives: amount,
    members: amount,
    multiplier: z.number().finite().positive().max(10),
  }),
});
const signed = z.number().int().min(-defaults.maxBalance).max(defaults.maxBalance);
export const saveGameSchema = z
  .strictObject({
    schemaVersion: z.literal(2),
    contentVersion: z.literal(defaults.version),
    revision: amount,
    economy: z.strictObject({
      wallet: resourceAmountsSchema,
      stock: z.record(id, amount.max(defaults.maxStock)),
      upgrades: z.record(id, amount),
      collections: uniqueIds,
      display: id.nullable(),
      paidDiscoveries: z
        .array(
          z
            .string()
            .min(1)
            .max(200)
            .regex(/^[a-zA-Z0-9_.:/-]+$/),
        )
        .refine((ids) => new Set(ids).size === ids.length, 'Duplicate evidence'),
      ledger: z.array(
        z.strictObject({
          id,
          fingerprint: z.string().min(1).max(20000),
          revision: amount.min(1),
          delta: z.strictObject({
            credits: signed,
            research: signed,
            fragments: signed,
            materials: signed,
          }),
          reward: reward.nullable(),
        }),
      ),
    }),
  })
  .superRefine((s, ctx) => {
    const fail = (message: string) => ctx.addIssue({ code: 'custom', message });
    if (s.economy.ledger.length !== s.revision) fail('Ledger revision mismatch');
    if (new Set(s.economy.ledger.map((e) => e.id)).size !== s.economy.ledger.length)
      fail('Duplicate transaction');
    s.economy.ledger.forEach((e, i) => {
      if (e.revision !== i + 1) fail('Ledger order');
    });
    for (const k of ['credits', 'research', 'fragments', 'materials'] as const)
      if (s.economy.ledger.reduce((v, e) => v + e.delta[k], 0) !== s.economy.wallet[k])
        fail('Wallet does not match ledger');
    for (const [key, n] of Object.entries(s.economy.upgrades)) {
      const u = defaults.upgrades.find((u) => u.id === key);
      if (!u || n < 1 || n > u.costs.length) fail('Unknown upgrade or level');
    }
    const stock = new Set(
      [...defaults.shop, ...defaults.recipes]
        .map((o) => o.output)
        .filter((id) => id !== 'materials'),
    );
    if (Object.keys(s.economy.stock).some((id) => !stock.has(id))) fail('Unknown stock');
    if (s.economy.collections.some((id) => !defaults.collections.some((c) => c.id === id)))
      fail('Unknown collection');
    if (s.economy.display && !s.economy.collections.includes(s.economy.display))
      fail('Unowned display');
  });
const offerSchema = z.strictObject({
  id,
  name: id,
  cost: resourceAmountsSchema,
  ingredients: z.record(id, amount.min(1)),
  output: id,
  quantity: amount.min(1).max(999),
});
export const economyCatalogSchema = z
  .strictObject({
    version: id,
    maxBalance: amount.min(1),
    maxStock: amount.min(1).max(999),
    starter: resourceAmountsSchema,
    rewards: z.strictObject({ materialsPerArtifact: amount, fragmentsPerSpirit: amount }),
    shop: z.array(offerSchema),
    recipes: z.array(offerSchema),
    upgrades: z.array(
      z.strictObject({ id, name: id, costs: z.array(resourceAmountsSchema).min(1).max(10) }),
    ),
    collections: z.array(z.strictObject({ id, name: id, cargoIds: uniqueIds.min(1) })),
    strings: z.strictObject({
      vi: z.record(z.string(), z.string()),
      en: z.record(z.string(), z.string()),
    }),
  })
  .superRefine((c, ctx) => {
    const fail = (message: string) => ctx.addIssue({ code: 'custom', message });
    for (const list of [c.shop, c.recipes, c.upgrades, c.collections]) {
      if (new Set(list.map((i) => i.id)).size !== list.length) fail('Duplicate catalog IDs');
      for (const i of list)
        for (const locale of ['vi', 'en'] as const)
          if (!c.strings[locale][i.name]) fail('Missing translation');
    }
    if ([...c.shop, ...c.recipes].some((o) => Object.values(o.cost).every((n) => n === 0)))
      fail('Free offers are not permitted');
    const outputs = new Set([...c.shop, ...c.recipes].map((o) => o.output));
    for (const o of [...c.shop, ...c.recipes])
      if (Object.keys(o.ingredients).some((id) => !outputs.has(id))) fail('Unknown ingredient');
  });
export const economyCatalog: EconomyCatalog = economyCatalogSchema.parse(defaults);
export function parseSaveGame(value: unknown): SaveGame {
  return saveGameSchema.parse(value);
}

const legacySchema = z.strictObject({
  schemaVersion: z.literal(1),
  contentVersion: z.literal(defaults.version),
  revision: z.literal(0),
  credits: amount,
  research: amount,
  materials: amount,
});
/** Incompatibility must not trigger corruption recovery from an older snapshot. */
export class UnsupportedSaveVersionError extends Error {
  constructor() {
    super('Unsupported save version');
    this.name = 'UnsupportedSaveVersionError';
  }
}

/** No version guessing or silent reset. The adapter preserves the original before migration. */
export class SaveMigration {
  static migrate(input: unknown): SaveGame {
    if (typeof input === 'object' && input !== null) {
      if (
        ('schemaVersion' in input &&
          typeof input.schemaVersion === 'number' &&
          Number.isInteger(input.schemaVersion) &&
          input.schemaVersion > 0 &&
          input.schemaVersion !== 1 &&
          input.schemaVersion !== 2) ||
        ('contentVersion' in input &&
          typeof input.contentVersion === 'string' &&
          input.contentVersion.length > 0 &&
          input.contentVersion !== defaults.version)
      )
        throw new UnsupportedSaveVersionError();
    }
    if (
      typeof input === 'object' &&
      input !== null &&
      'schemaVersion' in input &&
      input.schemaVersion === 1
    ) {
      const old = legacySchema.parse(input);
      const wallet = {
        credits: old.credits,
        research: old.research,
        fragments: 0,
        materials: old.materials,
      };
      return parseSaveGame({
        schemaVersion: 2,
        contentVersion: old.contentVersion,
        revision: 1,
        economy: {
          wallet,
          stock: {},
          upgrades: {},
          collections: [],
          display: null,
          paidDiscoveries: [],
          ledger: [
            {
              id: 'migration:v1',
              fingerprint: 'migration:v1',
              revision: 1,
              delta: wallet,
              reward: null,
            },
          ],
        },
      });
    }
    return parseSaveGame(input);
  }
}
