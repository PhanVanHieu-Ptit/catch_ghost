import type { Disposable } from '@da-hanh/shared';

/** Acquire in dependency order; destroy in reverse order, including partial initialization. */
export class ResourceScope implements Disposable {
  private readonly cleanups: (() => void)[] = [];
  private destroyed = false;

  get disposed(): boolean {
    return this.destroyed;
  }

  defer(cleanup: () => void): void {
    if (this.destroyed) cleanup();
    else this.cleanups.push(cleanup);
  }

  own<T extends Disposable>(resource: T): T {
    this.defer(() => resource.dispose());
    return resource;
  }

  dispose(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    const errors: unknown[] = [];
    for (const cleanup of this.cleanups.reverse()) {
      try {
        cleanup();
      } catch (error) {
        errors.push(error);
      }
    }
    this.cleanups.length = 0;
    if (errors.length) throw new AggregateError(errors, 'Resource cleanup failed');
  }
}
