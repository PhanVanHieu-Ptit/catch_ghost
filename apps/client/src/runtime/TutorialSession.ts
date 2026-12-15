import { createStore } from 'zustand/vanilla';
import {
  BaseSystem,
  CaptureBench,
  CaptureSession,
  FixedStepRunner,
  GameModeRegistry,
  MissionSystem,
} from '@da-hanh/game-core';
import {
  baseCatalog,
  captureTuning,
  ghostCatalog,
  missionCatalog,
  storyCatalog,
} from '@da-hanh/content';
import type { CaptureAction, MissionAction } from '@da-hanh/shared';
import { InventoryController } from './InventoryController.js';
import { AnomalySession } from './AnomalySession.js';
import type { MissionView } from './MissionController.js';
import type { SessionSnapshot } from './sessionStore.js';
export const tutorialLessons = [
  'movement',
  'carry',
  'equipment',
  'identify',
  'capture',
  'anomaly',
  'extract',
  'upgrade',
] as const;
export const TUTORIAL_KEY = 'dh.tutorial.v1';
export function parseTutorialProgress(raw: unknown): number {
  if (!raw || typeof raw !== 'object') return 0;
  const v = raw as Record<string, unknown>;
  return v.version === 1 &&
    typeof v.lesson === 'number' &&
    Number.isInteger(v.lesson) &&
    v.lesson >= 0 &&
    v.lesson <= 8
    ? v.lesson
    : 0;
}
/** Isolated real authorities, never attached to profile persistence or online rewards. */
export class TutorialSession {
  readonly inventory = new InventoryController();
  readonly anomaly = new AnomalySession(
    'training',
    { difficulty: 'guided', players: 1, progress: 0 },
    25,
  );
  readonly base = new BaseSystem(baseCatalog);
  readonly capture: CaptureSession;
  private readonly trainingRun = new GameModeRegistry(storyCatalog).createMission(
    missionCatalog,
    'training',
  );
  readonly mission = new MissionSystem('tutorial-extraction', this.trainingRun.catalog, {
    definitionId: 'training',
    ghost: ghostCatalog.ghosts[0]!,
    capture: captureTuning,
    gameMode: this.trainingRun.mode,
  });
  readonly store = createStore(() => ({
    lesson: 0,
    completed: false,
    moved: false,
    looked: false,
    carried: false,
    capture: null as ReturnType<CaptureSession['snapshot']> | null,
    base: this.base.snapshot(),
    mission: null as MissionView | null,
  }));
  private sequence = 0;
  private disposed = false;
  private missionError: MissionView['error'] = null;
  private origin: { x: number; z: number; yaw: number; pitch: number } | null = null;
  private carryOrigin: { x: number; z: number; id: string } | null = null;
  private readonly runner = new FixedStepRunner({ fixedStepHz: 30, maxCatchupSteps: 10 }, (dt) => {
    const lesson = this.store.getState().lesson;
    if (lesson === 3 || lesson === 4) this.capture.step(dt);
    if (lesson === 6) this.mission.step(dt);
  });
  constructor(lesson = 0) {
    const bench = new CaptureBench({
      rarity: 'Common',
      anomaly: 0,
      equipment: 'baseline',
      spiritState: 'weakened',
    });
    bench.actors.set('trainee', { battery: 100, connected: true });
    this.capture = new CaptureSession(
      'tutorial-capture',
      'practice-spirit',
      ghostCatalog.ghosts[0]!,
      captureTuning,
      bench,
      true,
    );
    this.capture.join('trainee');
    this.mission.addActor('trainee');
    this.inventory.startSolo(['investigator-1']);
    this.setLesson(lesson);
  }
  setLesson(lesson: number): void {
    this.runner.reset();
    this.origin = null;
    this.carryOrigin = null;
    this.store.setState({
      lesson,
      completed: lesson === 8,
      moved: false,
      looked: false,
      carried: false,
    });
    this.publish();
  }
  observe(s: SessionSnapshot, yaw: number, pitch: number): void {
    if (this.disposed) return;
    this.origin ??= { x: s.x, z: s.z, yaw, pitch };
    const before = this.store.getState();
    const moved = before.moved || Math.hypot(s.x - this.origin.x, s.z - this.origin.z) >= 1;
    const angle = Math.atan2(Math.sin(yaw - this.origin.yaw), Math.cos(yaw - this.origin.yaw));
    const looked = before.looked || Math.hypot(angle, pitch - this.origin.pitch) >= 0.2;
    if (s.held && this.carryOrigin?.id !== s.held.id)
      this.carryOrigin = { x: s.x, z: s.z, id: s.held.id };
    const carried =
      before.carried ||
      !!(
        s.held &&
        this.carryOrigin &&
        Math.hypot(s.x - this.carryOrigin.x, s.z - this.carryOrigin.z) >= 1
      );
    if (!s.held) this.carryOrigin = null;
    this.store.setState({ moved, looked, carried });
    this.publish();
  }
  captureCommand(action: CaptureAction): void {
    if (this.disposed) return;
    this.capture.command('trainee', {
      sessionId: this.capture.id,
      attempt: this.capture.snapshot().attempt,
      sequence: ++this.sequence,
      action,
    });
    this.publish();
  }
  missionCommand(action: MissionAction): void {
    if (this.disposed) return;
    const s = this.mission.snapshot();
    const receipt = this.mission.command('trainee', {
      missionId: s.id,
      sequence: ++this.sequence,
      expectedRevision: s.revision,
      action,
    });
    this.missionError = receipt.error;
    this.publish();
  }
  upgrade(): void {
    if (this.disposed) return;
    this.base.command({ type: 'upgrade', id: 'open-rest' }, this.base.snapshot().revision);
    this.publish();
  }
  advance(dt: number): void {
    if (this.disposed) return;
    this.runner.advance(dt);
    if (this.store.getState().lesson === 5) this.anomaly.advance(dt);
    this.publish();
  }
  private publish(): void {
    const s = this.store.getState(),
      capture = this.capture.snapshot(),
      mission = this.mission.snapshot();
    const done =
      [
        s.moved && s.looked,
        s.carried,
        this.inventory.store.getState().snapshot?.effects.some((e) => e.kind === 'scan') ?? false,
        capture.identifiedAs !== null &&
          !['detect', 'scan', 'identify'].includes(capture.progress.stage),
        capture.result?.outcome === 'captured',
        this.anomaly.snapshot().collected && this.anomaly.snapshot().anchors.includes('archive'),
        mission.manifest?.outcome === 'Success' &&
          mission.manifest.cargo.some((c) => c.kind === 'artifact' && c.custody === 'extracted'),
        this.base.snapshot().upgrades.includes('open-rest'),
        true,
      ][s.lesson] ?? false;
    this.store.setState({
      completed: s.completed || done,
      capture,
      base: this.base.snapshot(),
      mission: {
        catalog: this.trainingRun.catalog,
        snapshot: mission,
        actorId: 'trainee',
        roomId: null,
        status: 'active',
        error: this.missionError,
        pending: false,
      },
    });
  }
  dispose(): void {
    this.disposed = true;
    this.inventory.dispose();
    this.anomaly.dispose();
    this.capture.dispose();
    this.mission.dispose();
    this.runner.reset();
  }
}
