import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  CaptureBench,
  CaptureSession,
  MemoryMissionSettlement,
  MissionSystem,
} from '@da-hanh/game-core';
import { captureTuning, ghostCatalog, missionCatalog } from '@da-hanh/content';
import type { GhostEvent, NetworkWorld } from '@da-hanh/shared';
import { AudioManager } from '../rendering/AudioManager.js';
import { GameplayAudio } from './GameplayAudio.js';

const managers: AudioManager[] = [];
function fixture() {
  const audio = new AudioManager();
  managers.push(audio);
  return {
    audio,
    presenter: new GameplayAudio(audio),
    play: vi.spyOn(audio, 'play'),
    footstep: vi.spyOn(audio, 'footstep'),
  };
}
afterEach(() => {
  for (const manager of managers.splice(0)) manager.dispose();
});
const event = (id: string, patch: Partial<GhostEvent> = {}): GhostEvent => ({
  id,
  ghostId: 'g',
  at: 1,
  type: 'warning',
  reason: 'windup',
  state: 'Interact',
  cue: 'unused',
  ...patch,
});
const positions = new Map([['g', { x: 3, y: 1, z: -1 }]]);
function capture() {
  const bench = new CaptureBench({
    rarity: 'Common',
    anomaly: 0,
    equipment: 'baseline',
    spiritState: 'weakened',
  });
  bench.actors.set('a', { battery: 100, connected: true });
  const session = new CaptureSession(
    'capture',
    'g',
    ghostCatalog.ghosts[0]!,
    captureTuning,
    bench,
    true,
  );
  session.join('a');
  return session.snapshot();
}

describe('authority event audio adapters', () => {
  it('deduplicates replicated warnings and ignores stale or uninterested ghost events', () => {
    const { presenter, play, audio } = fixture();
    const events = [
      event('g/1'),
      event('g/2', { at: 0 }),
      event('hidden/1', { ghostId: 'hidden' }),
    ];
    presenter.ghosts(events, positions, 1);
    presenter.ghosts(events, positions, 1.1);
    expect(play).toHaveBeenCalledTimes(1);
    expect(audio.getSignals()).toMatchObject([{ key: 'windup', direction: 'right' }]);
    presenter.ghosts([event('g/3', { type: 'transition', state: 'Chase' })], positions, 1.2);
    expect(play).toHaveBeenLastCalledWith(
      'chase',
      expect.objectContaining({ position: positions.get('g') }),
    );
  });
  it('reports capture stage/beat/result changes once, even muted; revisions alone are silent', () => {
    const { presenter, play } = fixture(),
      snapshot = capture();
    presenter.captureSnapshot(snapshot);
    for (let i = 1; i < 12; i++)
      presenter.captureSnapshot({ ...snapshot, revision: snapshot.revision + i });
    expect(play).not.toHaveBeenCalled();
    const scan = { ...snapshot, progress: { ...snapshot.progress, stage: 'scan' as const } };
    presenter.captureSnapshot(scan);
    presenter.captureSnapshot(scan);
    expect(play).toHaveBeenCalledTimes(1);
    expect(play).toHaveBeenLastCalledWith('equipment');
    presenter.captureSnapshot({ ...scan, feedback: 'incorrect' });
    expect(play).toHaveBeenLastCalledWith('blocked');
    const beat = {
      ...scan,
      time: 9.9,
      nextBeatAt: 10,
      progress: { ...scan.progress, stage: 'challenge' as const, challenge: 'rhythm' as const },
      rules: { ...scan.rules, beatWindow: 0.2 },
    };
    presenter.captureSnapshot(beat);
    presenter.captureSnapshot(beat);
    expect(
      play.mock.calls.filter(([id, options]) => id === 'equipment' && options?.caption === false),
    ).toHaveLength(1);
  });
  it('maps actual mission launch/countdown and local cargo changes without replay on snapshots', () => {
    const { presenter, play } = fixture();
    const system = new MissionSystem(
      'audio-mission',
      missionCatalog,
      { ghost: ghostCatalog.ghosts[0]!, capture: captureTuning },
      new MemoryMissionSettlement(),
    );
    system.addActor('a');
    const initial = system.snapshot();
    presenter.missionSnapshot(initial, 'a');
    const extracting = {
      ...initial,
      phase: 'Extraction' as const,
      launch: { operator: 'a', elapsed: 0, duration: 5 },
    };
    presenter.missionSnapshot(extracting, 'a');
    presenter.missionSnapshot(extracting, 'a');
    expect(play.mock.calls.filter(([id]) => id === 'extraction')).toHaveLength(1);
    presenter.missionSnapshot(
      { ...extracting, launch: { ...extracting.launch, elapsed: 1.1 } },
      'a',
    );
    expect(play).toHaveBeenLastCalledWith('countdown');
  });
  it('keeps network threat music through mission updates and gives extraction highest priority', () => {
    const { presenter, audio } = fixture(),
      music = vi.spyOn(audio, 'setMusic');
    const world = {
      time: 1,
      players: {},
      ghosts: { g: { id: 'g', state: 'Chase' } },
    } as unknown as NetworkWorld;
    presenter.networkSnapshot(world, 'a');
    expect(music).toHaveBeenLastCalledWith('danger');
    const mission = new MissionSystem(
      'music',
      missionCatalog,
      { ghost: ghostCatalog.ghosts[0]!, capture: captureTuning },
      new MemoryMissionSettlement(),
    ).snapshot();
    presenter.missionSnapshot(mission, 'a');
    expect(music).toHaveBeenLastCalledWith('danger');
    presenter.missionSnapshot({ ...mission, phase: 'Extraction' }, 'a');
    expect(music).toHaveBeenLastCalledWith('extraction');
  });
  it('uses replicated door/movement changes and suppresses footsteps on pose epoch changes', () => {
    const { presenter, play, footstep } = fixture();
    const base = {
      tick: 1,
      time: 1,
      players: {
        a: {
          id: 'a',
          nodeId: 'entry',
          epoch: 1,
          acknowledgedInput: 0,
          input: null,
          animation: 'Walking',
          connected: true,
          position: { x: 0, y: 0, z: 1 },
          yaw: 0,
          pitch: 0,
        },
      },
      doors: {
        d: { id: 'd', nodeId: 'entry', open: false, version: 1, position: { x: 0, y: 0, z: 0 } },
      },
      artifacts: {},
      ghosts: {},
      inventories: {},
      ghostEvents: [],
      ghostEffects: [],
      effects: [],
      anomaly: {},
    } as unknown as NetworkWorld;
    presenter.networkSnapshot(base, 'a');
    const moved = {
      ...base,
      time: 2,
      players: { a: { ...base.players.a!, position: { x: 0.3, y: 0, z: 1 } } },
      doors: { d: { ...base.doors.d!, open: true, version: 2 } },
    };
    presenter.networkSnapshot(moved, 'a');
    presenter.networkSnapshot(moved, 'a');
    expect(play.mock.calls.filter(([id]) => id === 'door')).toHaveLength(1);
    expect(footstep).toHaveBeenCalledTimes(1);
    presenter.networkSnapshot(
      {
        ...moved,
        time: 3,
        players: { a: { ...moved.players.a, epoch: 2, position: { x: 12, y: 0, z: 0 } } },
      },
      'a',
    );
    expect(footstep).toHaveBeenCalledTimes(1);
  });
});
