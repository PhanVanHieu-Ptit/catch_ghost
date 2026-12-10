import { CharacterAuthority, MissionSystem } from '@da-hanh/game-core';
import {
  captureTuning,
  characterCatalog,
  ghostCatalog,
  missionCatalog,
  type MultiplayerTuning,
} from '@da-hanh/content';
import type {
  MissionAction,
  MissionCommand,
  MissionReceipt,
  MissionSnapshot,
  PlayerState,
} from '@da-hanh/shared';

/** Transport-free adapter around the existing authoritative mission rules. */
export class MatchSimulation {
  private readonly mission: MissionSystem;
  private readonly sequences = new Map<string, number>();
  private readonly equipment = new Map<string, readonly string[]>();
  constructor(
    id: string,
    players: readonly PlayerState[],
    definitionId: string,
    difficulty: MissionSnapshot['difficulty'],
    tuning: MultiplayerTuning,
  ) {
    this.mission = new MissionSystem(
      id,
      {
        ...missionCatalog,
        rules: { ...missionCatalog.rules, disconnectGraceSeconds: tuning.reconnectSeconds },
      },
      { ghost: ghostCatalog.ghosts[0]!, capture: captureTuning, definitionId },
      undefined,
      new CharacterAuthority(characterCatalog),
    );
    for (const p of players) {
      if (!this.mission.addActor(p.id)) throw new Error('Invalid roster');
      this.equipment.set(p.id, [...p.equipment]);
      this.apply(p.id, { type: 'character', action: { type: 'selectRole', roleId: p.character } });
    }
    const host = players[0]!.id;
    this.apply(host, { type: 'prepare' });
    this.apply(host, { type: 'configure', definitionId, difficulty });
    for (const p of players) this.apply(p.id, { type: 'ready' });
    if (!this.apply(host, { type: 'deploy' }).ok) throw new Error('Unable to initialize match');
  }
  private apply(
    actor: string,
    action: MissionAction,
    expectedRevision = this.snapshot().revision,
  ): MissionReceipt {
    const sequence = (this.sequences.get(actor) ?? 0) + 1;
    this.sequences.set(actor, sequence);
    return this.mission.command(actor, {
      missionId: this.mission.id,
      sequence,
      expectedRevision,
      action,
    });
  }
  command(actor: string, command: MissionCommand): MissionReceipt {
    const fail = (error: MissionReceipt['error']): MissionReceipt => ({
      sequence: command.sequence,
      ok: false,
      error,
      revision: this.snapshot().revision,
    });
    if (command.missionId !== this.mission.id) return fail('invalid');
    if (
      ['prepare', 'configure', 'ready', 'deploy', 'character', 'leave', 'settle'].includes(
        command.action.type,
      )
    )
      return fail('phase');
    const kit = this.equipment.get(actor) ?? [];
    if (command.action.type === 'capture') {
      const type = command.action.action.type;
      if (
        (type === 'stabilize' && !kit.includes('spatial-anchor')) ||
        (['start', 'adjust', 'seal'].includes(type) && !kit.includes('audio-emitter'))
      )
        return fail('invalid');
    }
    return {
      ...this.apply(actor, command.action, command.expectedRevision),
      sequence: command.sequence,
    };
  }
  step(dt: number): void {
    this.mission.step(dt);
    if (this.snapshot().manifest && this.snapshot().phase !== 'Settlement') this.mission.settle();
  }
  disconnect(actor: string): void {
    this.mission.disconnect(actor);
  }
  reconnect(actor: string): boolean {
    // A resolved mission is read-only, but its roster can still reconnect to read results.
    if (this.snapshot().manifest) return this.snapshot().actors.some((a) => a.id === actor);
    return this.mission.reconnect(actor);
  }
  leave(actor: string): void {
    this.apply(actor, { type: 'leave' });
  }
  snapshot(): MissionSnapshot {
    return this.mission.snapshot();
  }
  dispose(): void {
    this.mission.dispose();
    this.sequences.clear();
    this.equipment.clear();
  }
}
