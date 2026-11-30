import { Room } from '@colyseus/core';
import { pingSchema } from '@da-hanh/protocol';

/** Development transport probe only. No mission state, positions or rewards. */
export class DiagnosticsRoom extends Room {
  override maxClients = 4;
  override maxMessagesPerSecond = 10;

  override onCreate(): void {
    this.onMessage<unknown>('ping', (client, payload) => {
      const parsed = pingSchema.safeParse(payload);
      if (!parsed.success) {
        client.send('protocol-error', { code: 'INVALID_MESSAGE' });
        return;
      }
      client.send('pong', parsed.data);
    });
    this.onMessage('*', (client) => {
      client.send('protocol-error', { code: 'INVALID_MESSAGE' });
    });
  }
}
