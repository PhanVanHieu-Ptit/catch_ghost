import { Room, type Client } from '@colyseus/core';
import { CaptureBench, CaptureSession, FixedStepRunner } from '@da-hanh/game-core';
import { captureTuning, ghostCatalog } from '@da-hanh/content';
import { captureCommandSchema, captureOptionsSchema } from '@da-hanh/protocol';

/** In-memory authoritative capture bench. Does not grant mission/account progression. */
export class CaptureRoom extends Room {
  override maxClients = 4;
  override maxMessagesPerSecond = 40;
  private session!: CaptureSession;
  private bench!: CaptureBench;
  private broadcastSeconds = 0;
  override onCreate(options: unknown): void {
    const scenario = captureOptionsSchema.parse(options);
    const ghost = ghostCatalog.ghosts.find((g) => g.id === scenario.speciesId);
    if (!ghost) throw new Error('Unknown spirit');
    this.bench = new CaptureBench(scenario);
    this.session = new CaptureSession(
      this.roomId,
      `${this.roomId}/spirit`,
      ghost,
      captureTuning,
      this.bench,
      scenario.assistedRhythm,
    );
    const runner = new FixedStepRunner({ fixedStepHz: 30, maxCatchupSteps: 10 }, (dt) => {
      this.session.step(dt);
      this.broadcastSeconds += dt;
      if (this.broadcastSeconds >= 0.1 - 1e-9) {
        this.broadcastSeconds = 0;
        this.broadcast('capture-snapshot', this.session.snapshot());
      }
    });
    this.setSimulationInterval((delta) => runner.advance(delta / 1000), 1000 / 30);
    this.onMessage<unknown>('capture-command', (client, payload) => {
      const parsed = captureCommandSchema.safeParse(payload);
      if (!parsed.success || !this.session.command(client.sessionId, parsed.data)) {
        client.send('capture-rejected', { code: 'INVALID_COMMAND' });
      }
      // Once a capsule is reserved, only the current roster may participate.
      const snapshot = this.session.snapshot();
      if (
        snapshot.progress.stage === 'challenge' ||
        snapshot.progress.stage === 'seal' ||
        snapshot.result?.outcome === 'captured'
      )
        void this.lock();
      else void this.unlock();
      this.broadcast('capture-snapshot', snapshot);
    });
    this.onMessage('*', (client) => client.send('capture-rejected', { code: 'INVALID_COMMAND' }));
  }
  override onJoin(client: Client): void {
    this.bench.actors.set(client.sessionId, { battery: 100, connected: true });
    if (!this.session.join(client.sessionId)) {
      this.bench.actors.delete(client.sessionId);
      throw new Error('Capture roster is locked');
    }
    client.send('capture-welcome', { actorId: client.sessionId, roomId: this.roomId });
    this.broadcast('capture-snapshot', this.session.snapshot());
  }
  private detach(client: Client): void {
    this.bench.actors.delete(client.sessionId);
    this.session.leave(client.sessionId);
    if (this.session.snapshot().result?.outcome !== 'captured') void this.unlock();
    this.broadcast('capture-snapshot', this.session.snapshot());
  }
  override onDrop(client: Client): void {
    this.detach(client);
  }
  override onLeave(client: Client): void {
    this.detach(client);
  }
  override onDispose(): void {
    this.session?.dispose();
  }
}
