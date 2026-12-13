import { Room, type Client } from '@colyseus/core';
import {
  CharacterAuthority,
  GameModeRegistry,
  FixedStepRunner,
  MemoryMissionSettlement,
  MissionSystem,
} from '@da-hanh/game-core';
import {
  characterCatalog,
  captureTuning,
  ghostCatalog,
  missionCatalog,
  storyCatalog,
} from '@da-hanh/content';
import type { MissionManifest, MissionReward } from '@da-hanh/shared';
import type { PostgresEconomy } from '../persistence/PostgresEconomy.js';
import { missionCommandSchema, missionRoomOptionsSchema } from '@da-hanh/protocol';

// Explicit ephemeral fallback when DATABASE_URL is absent.
const settlement = new MemoryMissionSettlement();
export class MissionRoom extends Room {
  override maxClients = 4;
  override maxMessagesPerSecond = 30;
  private mission!: MissionSystem;
  protected persistence: PostgresEconomy | undefined;
  private accounts: Record<string, string> = {};
  private pendingRewards: MissionReward[] | null = null;
  private settling = false;
  private retryAt = 0;
  private heartbeatAt = 0;
  override async onAuth(_client: Client, options: unknown): Promise<unknown> {
    if (!this.persistence) return true;
    const token =
      typeof options === 'object' && options !== null && 'accountToken' in options
        ? options.accountToken
        : undefined;
    return this.persistence.authenticate(token);
  }
  private durableSettle(manifest: MissionManifest): readonly MissionReward[] {
    if (this.pendingRewards) return this.pendingRewards;
    if (!this.settling && Date.now() >= this.retryAt) {
      this.settling = true;
      void this.persistence!.settle(manifest, { ...this.accounts }).then(
        (rewards) => {
          this.pendingRewards = rewards;
          this.settling = false;
        },
        () => {
          this.settling = false;
          this.retryAt = Date.now() + 2000;
        },
      );
    }
    throw new Error('Settlement pending');
  }
  override onCreate(options: unknown = {}): void {
    const parsed = missionRoomOptionsSchema.parse(options);
    const run = parsed.modeId
      ? new GameModeRegistry(storyCatalog).createMission(
          missionCatalog,
          parsed.modeId,
          parsed.custom ? { custom: parsed.custom } : {},
        )
      : undefined;
    const catalog = run?.catalog ?? missionCatalog;
    const definitionId = run ? catalog.missions[0]!.id : parsed.definitionId;
    if (!catalog.missions.some((m) => m.id === definitionId))
      throw new Error('Invalid mission definition');
    this.mission = new MissionSystem(
      this.roomId,
      catalog,
      {
        ghost: ghostCatalog.ghosts[0]!,
        capture: captureTuning,
        definitionId,
        ...(run ? { gameMode: run.mode } : {}),
      },
      this.persistence ? { settle: (m) => this.durableSettle(m) } : settlement,
      new CharacterAuthority(characterCatalog),
    );
    let publish = 0;
    const runner = new FixedStepRunner({ fixedStepHz: 30, maxCatchupSteps: 10 }, (dt) => {
      this.mission.step(dt);
      if (this.persistence && Date.now() >= this.heartbeatAt) {
        this.heartbeatAt = Date.now() + 20000;
        void this.persistence.heartbeat(this.roomId).catch(() => undefined);
      }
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
  override async onJoin(client: Client): Promise<void> {
    if (this.persistence) {
      const auth = client.auth as { id: string; token: string };
      if (Object.values(this.accounts).includes(auth.id))
        throw new Error('Account already in roster');
      this.accounts[client.sessionId] = auth.id;
      try {
        await this.persistence.enterMission(auth.id, this.roomId);
      } catch (error) {
        delete this.accounts[client.sessionId];
        throw error;
      }
      client.send('account-token', auth.token);
    }
    if (!this.mission.addActor(client.sessionId)) {
      const id = this.accounts[client.sessionId];
      if (id) {
        delete this.accounts[client.sessionId];
        await this.persistence?.leaveMission(id, this.roomId);
      }
      throw new Error('Mission roster is locked');
    }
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
    if (s.phase === 'Created' || s.phase === 'Preparing') {
      const account = this.accounts[client.sessionId];
      delete this.accounts[client.sessionId];
      if (account) void this.persistence?.leaveMission(account, this.roomId).catch(() => undefined);
    }
    this.broadcast('mission-snapshot', this.mission.snapshot());
  }
  override async onDispose(): Promise<void> {
    const manifest = this.mission?.snapshot().manifest;
    if (this.persistence) {
      // The durable job survives room disposal and is retried by the server worker.
      if (manifest) {
        try {
          await this.persistence.settle(manifest, this.accounts);
        } catch {
          /* pending job remains */
        }
      } else
        await Promise.all(
          Object.values(this.accounts).map((id) =>
            this.persistence!.leaveMission(id, this.roomId).catch(() => undefined),
          ),
        );
    }
    this.mission?.dispose();
  }
}
