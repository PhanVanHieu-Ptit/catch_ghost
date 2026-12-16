import { CharacterAuthority, CooperativeSystem, MissionSystem } from '@da-hanh/game-core';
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
  InputBatch,
  DoorCommand,
  TeamCommand,
  TeamReceipt,
} from '@da-hanh/shared';
import { WorldSimulation } from './WorldSimulation.js';
import { missionCommandSchema } from '@da-hanh/protocol';

/** Transport-free adapter around the existing authoritative mission rules. */
export class MatchSimulation {
  private readonly mission: MissionSystem;
  readonly world: WorldSimulation;
  readonly cooperation: CooperativeSystem;
  private readonly cancelled = new Set<string>();
  private readonly launchRetry = new Map<string, number>();
  private readonly sequences = new Map<string, number>();
  private readonly equipment = new Map<string, readonly string[]>();
  constructor(
    id: string,
    players: readonly PlayerState[],
    definitionId: string,
    difficulty: MissionSnapshot['difficulty'],
    private readonly tuning: MultiplayerTuning,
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
    this.world = new WorldSimulation(this.mission, players, tuning);
    this.cooperation = new CooperativeSystem(this.mission, players, tuning.cooperation, this.world);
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
    if (!missionCommandSchema.safeParse(command).success || command.missionId !== this.mission.id)
      return fail('invalid');
    if (
      ['prepare', 'configure', 'ready', 'deploy', 'character', 'leave', 'settle'].includes(
        command.action.type,
      )
    )
      return fail('phase');
    // Cargo already committed to the team cannot be removed to sabotage extraction.
    if (command.action.type === 'withdraw') return fail('custody');
    const snapshot = this.snapshot();
    if (
      ['deposit', 'drop', 'carryOffer'].includes(command.action.type) &&
      'itemId' in command.action
    ) {
      const itemId = command.action.itemId;
      const item = snapshot.cargo.find((c) => c.id === itemId);
      if (
        !item ||
        item.custody !== 'carried' ||
        (item.owner !== actor && !(command.action.type === 'drop' && item.partnerId === actor))
      )
        return fail('custody');
    }
    const launchOperator =
      snapshot.launch?.operator ?? snapshot.channels.find((c) => c.type === 'launch')?.actorId;
    if (command.action.type === 'launch' && snapshot.time < (this.launchRetry.get(actor) ?? 0))
      return fail('busy');
    const teamCancel =
      command.action.type === 'cancel' && launchOperator && launchOperator !== actor;
    // During a departure request, teammates may board, deposit, release cargo or rescue.
    // Movement can only approach the anchor, so repeatedly leaving cannot invalidate consent forever.
    if (launchOperator && launchOperator !== actor) {
      const action = command.action;
      if (!['cancel', 'move', 'revive', 'deposit', 'drop'].includes(action.type))
        return fail('busy');
      if (action.type === 'move') {
        const distance = (from: string): number => {
          let frontier = [missionCatalog.extractionNode];
          const seen = new Set(frontier);
          for (let d = 0; frontier.length; d++) {
            if (frontier.includes(from)) return d;
            frontier = frontier
              .flatMap((id) => missionCatalog.nodes.find((n) => n.id === id)!.links)
              .filter((id) => {
                if (seen.has(id)) return false;
                seen.add(id);
                return true;
              });
          }
          return Infinity;
        };
        const node = snapshot.actors.find((a) => a.id === actor)?.nodeId;
        if (!node || distance(action.nodeId) >= distance(node)) return fail('position');
      }
    }
    if (teamCancel && this.cancelled.has(actor)) return fail('busy');
    const kit = this.equipment.get(actor) ?? [];
    if (!this.world.canInteract(actor, command.action)) return fail('position');
    if (command.action.type === 'move' && !this.world.canTravel(actor, command.action.nodeId))
      return fail('position');
    if (command.action.type === 'capture') {
      const type = command.action.action.type;
      if (
        (type === 'stabilize' && !kit.includes('spatial-anchor')) ||
        (['start', 'adjust', 'seal'].includes(type) && !kit.includes('audio-emitter'))
      )
        return fail('invalid');
    }
    const result = {
      ...this.apply(actor, command.action, command.expectedRevision),
      sequence: command.sequence,
    };
    if (result.ok) {
      this.cooperation.activity(actor);
      if (teamCancel) this.cancelled.add(actor);
      if (command.action.type === 'cancel' && launchOperator === actor)
        this.launchRetry.set(actor, snapshot.time + this.tuning.cooperation.launchRetrySeconds);
    }
    this.world.sync();
    return result;
  }
  step(dt: number): void {
    this.world.step(dt);
    this.mission.step(dt);
    this.cooperation.step(dt);
    this.world.sync();
    if (this.snapshot().manifest && this.snapshot().phase !== 'Settlement') this.mission.settle();
  }
  disconnect(actor: string): void {
    this.world.disconnect(actor);
    this.mission.disconnect(actor);
    this.world.sync();
  }
  reconnect(actor: string): boolean {
    // A resolved mission is read-only, but its roster can still reconnect to read results.
    if (this.snapshot().manifest) return this.snapshot().actors.some((a) => a.id === actor);
    const ok = this.mission.reconnect(actor);
    if (ok) this.cooperation.activity(actor);
    return ok;
  }
  leave(actor: string): void {
    this.world.disconnect(actor);
    this.apply(actor, { type: 'leave' });
    this.world.sync();
  }
  input(actor: string, batch: InputBatch): boolean {
    return this.world.input(actor, batch, () => this.cooperation.activity(actor));
  }
  door(actor: string, command: DoorCommand): boolean {
    const ok = this.world.door(actor, command);
    if (ok) this.cooperation.activity(actor);
    return ok;
  }
  team(actor: string, command: TeamCommand): TeamReceipt {
    return this.cooperation.command(actor, command);
  }
  snapshot(): MissionSnapshot {
    return this.mission.snapshot();
  }
  dispose(): void {
    this.cooperation.dispose();
    this.world.dispose();
    this.mission.dispose();
    this.sequences.clear();
    this.equipment.clear();
  }
}
