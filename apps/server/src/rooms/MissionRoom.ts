import { Room, type Client } from '@colyseus/core';
import {
  CharacterAuthority,
  FixedStepRunner,
  MemoryMissionSettlement,
  MissionSystem,
} from '@da-hanh/game-core';
import { characterCatalog, captureTuning, ghostCatalog, missionCatalog } from '@da-hanh/content';
import { missionCommandSchema } from '@da-hanh/protocol';

// Shared across rooms in this process. Account authentication and durable DB storage are separate work.
const settlement = new MemoryMissionSettlement();
export class MissionRoom extends Room {
  override maxClients = 4;
  override maxMessagesPerSecond = 30;
  private mission!: MissionSystem;
  override onCreate(options: unknown = {}): void {
    const definitionId =
      typeof options === 'object' && options !== null && 'definitionId' in options
        ? options.definitionId
        : 'collection';
    if (
      typeof definitionId !== 'string' ||
      !missionCatalog.missions.some((m) => m.id === definitionId)
    )
      throw new Error('Invalid mission definition');
    this.mission = new MissionSystem(
      this.roomId,
      missionCatalog,
      { ghost: ghostCatalog.ghosts[0]!, capture: captureTuning, definitionId },
      settlement,
      new CharacterAuthority(characterCatalog),
    );
    let publish = 0;
    const runner = new FixedStepRunner({ fixedStepHz: 30, maxCatchupSteps: 10 }, (dt) => {
      this.mission.step(dt);
      const snapshot = this.mission.snapshot();
      if (snapshot.manifest && snapshot.phase !== 'Settlement') this.mission.settle();
      publish += dt;
      if (publish + 1e-8 >= 0.1) {
        publish = 0;
        this.broadcast('mission-snapshot', this.mission.snapshot());
      }
    });
    this.setSimulationInterval((dt) => runner.advance(dt / 1000), 1000 / 30);
    this.onMessage<unknown>('mission-command', (client, payload) => {
      const parsed = missionCommandSchema.safeParse(payload);
      if (!parsed.success) {
        client.send('mission-invalid', { code: 'invalid' });
        return;
      }
      const receipt = this.mission.command(client.sessionId, parsed.data);
      if (this.mission.snapshot().phase === 'Loading') void this.lock();
      this.broadcast('mission-snapshot', this.mission.snapshot());
      client.send('mission-receipt', receipt);
    });
    this.onMessage('*', (client) => client.send('mission-invalid', { code: 'invalid' }));
  }
  override onJoin(client: Client): void {
    if (!this.mission.addActor(client.sessionId)) throw new Error('Mission roster is locked');
    this.broadcast('mission-snapshot', this.mission.snapshot());
  }
  override async onDrop(client: Client): Promise<void> {
    this.mission.disconnect(client.sessionId);
    this.broadcast('mission-snapshot', this.mission.snapshot());
    try {
      await this.allowReconnection(client, missionCatalog.rules.disconnectGraceSeconds);
      this.mission.reconnect(client.sessionId);
      this.broadcast('mission-snapshot', this.mission.snapshot());
    } catch {
      /* Fixed-step mission clock owns grace expiry and outcomes. */
    }
  }
  override onLeave(client: Client): void {
    const s = this.mission.snapshot();
    this.mission.command(client.sessionId, {
      missionId: s.id,
      sequence: Number.MAX_SAFE_INTEGER,
      expectedRevision: s.revision,
      action: { type: 'leave' },
    });
    this.broadcast('mission-snapshot', this.mission.snapshot());
  }
  override onDispose(): void {
    this.mission?.dispose();
  }
}
