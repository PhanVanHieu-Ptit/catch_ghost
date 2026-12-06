import { AppError, type GhostCatalog, type GhostDefinition, type Locale } from '@da-hanh/shared';
/** Content is validated/frozen at the content boundary; no content→simulation dependency. */
export class GhostRegistry {
  private readonly definitions = new Map<string, GhostDefinition>();
  constructor(readonly catalog: GhostCatalog) {
    for (const definition of catalog.ghosts) {
      if (this.definitions.has(definition.id)) throw new AppError('DUPLICATE_GHOST', definition.id);
      this.definitions.set(definition.id, definition);
    }
  }
  require(id: string): GhostDefinition {
    const definition = this.definitions.get(id);
    if (!definition) throw new AppError('UNKNOWN_GHOST', id);
    return definition;
  }
  all(): readonly GhostDefinition[] {
    return [...this.definitions.values()];
  }
  text(key: string, locale: Locale): string {
    return this.catalog.strings[locale][key] ?? key;
  }
}
