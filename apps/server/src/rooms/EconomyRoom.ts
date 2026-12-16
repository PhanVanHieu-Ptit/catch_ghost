import { Room, type Client } from '@colyseus/core';
import { economyCommandSchema, accountDeleteSchema } from '@da-hanh/protocol';
import { EconomyFailure } from '@da-hanh/game-core';
import type { PostgresEconomy } from '../persistence/PostgresEconomy.js';

export function economyRoom(repository: PostgresEconomy): new () => Room {
  return class EconomyRoom extends Room {
    override maxClients = 4;
    override maxMessagesPerSecond = 10;
    override async onAuth(
      _client: Client,
      options: unknown,
    ): Promise<{ id: string; token: string }> {
      const token =
        typeof options === 'object' && options !== null && 'token' in options
          ? options.token
          : undefined;
      return repository.authenticate(token);
    }
    override onCreate(): void {
      void this.setPrivate(true);
      this.onMessage<unknown>('account-delete', (c, raw) => {
        if (!accountDeleteSchema.safeParse(raw).success) {
          c.send('economy-error', 'invalid');
          return;
        }
        void repository.deleteAccount((c.auth as { id: string }).id).then(
          () => {
            c.send('account-deleted', { ok: true });
            void c.leave();
          },
          (e: unknown) => c.send('economy-error', e instanceof EconomyFailure ? e.code : 'storage'),
        );
      });
      this.onMessage('economy-refresh', (c) => {
        void this.refresh(c);
      });
      this.onMessage<unknown>('economy-command', (c, raw) => {
        const parsed = economyCommandSchema.safeParse(raw);
        if (!parsed.success) {
          c.send('economy-error', 'invalid');
          return;
        }
        void repository.command((c.auth as { id: string }).id, parsed.data).then(
          (save) => c.send('economy-save', save),
          (e: unknown) => c.send('economy-error', e instanceof EconomyFailure ? e.code : 'storage'),
        );
      });
    }
    override async onJoin(c: Client): Promise<void> {
      c.send('account-token', (c.auth as { token: string }).token);
      await this.refresh(c);
    }
    private async refresh(c: Client): Promise<void> {
      try {
        c.send('economy-save', await repository.load((c.auth as { id: string }).id));
      } catch {
        c.send('economy-error', 'storage');
      }
    }
  };
}
