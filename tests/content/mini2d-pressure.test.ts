import { describe, expect, it } from 'vitest';
import { mini2dConfig, mini2dStory, mini2dStorySchema } from '../../packages/content/src/index.js';
import { MiniRun, MiniGeometry, miniDistance } from '../../packages/game-core/src/index.js';
import type { MiniIntent } from '../../packages/game-core/src/mini2d/run.js';
const still: MiniIntent = { x: 0, y: 0, sprint: false, interact: false, light: false, drop: false };
const chapter = mini2dStory.chapters[0]!;
function create() {
  return new MiniRun(
    { ...mini2dConfig, ghosts: mini2dConfig.ghosts.map((g) => ({ ...g, wake: 999 })) },
    'pressure',
    undefined,
    chapter,
  );
}
function tick(run: MiniRun, seconds: number, input = still) {
  for (let i = 0; i < Math.ceil(seconds * 30); i++) run.step(1 / 30, input);
}
function fill(run: MiniRun) {
  for (const kind of ['cup', 'ticket', 'bell']) {
    run.position = { ...run.loot.find((i) => i.definition.kind === kind)!.position };
    run.interact();
  }
}
function connect(run: MiniRun) {
  fill(run);
  run.position = { ...chapter.operation.position };
  run.interact();
  tick(run, chapter.operation.seconds + 0.05);
}
describe('on-site story operation and escape pressure', () => {
  it('requires cargo and evidence, and never turns repeated early-return input into unconfirmed extraction', () => {
    const run = create();
    run.position = { ...chapter.operation.position };
    run.interact();
    expect(run.notice).toBe('needCargo');
    tick(run, 5);
    expect(run.linked).toBe(false);
    fill(run);
    run.position = { ...run.config.map.exit };
    run.interact();
    run.interact();
    tick(run, 2);
    expect(run.result).toBeNull();
    expect(run.early).toBe(true);
    run.confirmEarly(true);
    tick(run, 2);
    expect(run.result?.outcome).toBe('withdrawn');
    expect(run.result?.value).toBe(105);
  });
  it('rejects a full bag without the required evidence', () => {
    const run = create();
    for (const item of run.loot
      .filter((i) => i.definition.kind !== chapter.requiredRelic)
      .slice(0, 3)) {
      run.position = { ...item.position };
      run.interact();
    }
    run.position = { ...chapter.operation.position };
    run.interact();
    expect(run.notice).toBe('needCargo');
    expect(run.linkProgress).toBe(0);
  });
  it('cancels an interrupted connection, prevents dropping its evidence, and needs a fresh full channel', () => {
    const run = create();
    fill(run);
    run.position = { ...chapter.operation.position };
    run.interact();
    tick(run, 1);
    run.drop();
    expect(run.bag).toHaveLength(3);
    run.step(1 / 30, { ...still, x: 1 });
    expect(run.notice).toBe('linkInterrupted');
    expect(run.linkProgress).toBe(0);
    expect(run.escapeDeadline).toBeNull();
    run.interact();
    tick(run, chapter.operation.seconds + 0.05);
    expect(run.linked).toBe(true);
    expect(run.snapshot().operation?.phase).toBe('escape');
    expect(run.ghosts.every((g) => g.state === 'alert' && g.warning > 2)).toBe(true);
    const deadline = run.escapeDeadline;
    run.interact();
    expect(run.escapeDeadline).toBe(deadline);
  });
  it('takes damage and deadlines before connection or exit commits', () => {
    const active = new MiniRun(mini2dConfig, 'hit', undefined, chapter);
    fill(active);
    active.position = { ...chapter.operation.position };
    active.elapsed = 30;
    active.interact();
    active.linkProgress = 0.999;
    const ghost = active.ghosts[0]!;
    ghost.position = { ...active.position };
    ghost.state = 'chase';
    active.step(1 / 30, still);
    expect(active.hp).toBe(2);
    expect(active.linked).toBe(false);
    expect(active.linkProgress).toBe(0);
    const run = create();
    connect(run);
    run.position = { ...run.config.map.exit };
    run.interact();
    run.extraction = 0.999;
    run.elapsed = run.escapeDeadline! - 0.01;
    run.step(1 / 30, still);
    expect(run.result?.outcome).toBe('timeout');
    expect(run.result?.items).toHaveLength(0);
  });
  it('commits verified cargo once, permits safe retreat, and starts replays without alarm state', () => {
    const run = create();
    connect(run);
    run.position = { ...run.config.map.exit };
    run.interact();
    tick(run, 2);
    expect(run.result?.outcome).toBe('success');
    const result = run.result;
    tick(run, 100);
    expect(run.result).toBe(result);
    const replay = create();
    expect(replay.snapshot().operation).toEqual({ phase: 'search', progress: 0, remaining: null });
    expect(replay.bag).toHaveLength(0);
  });
  it('can finish every file through movement, collection, connection and escape with the real AI active', () => {
    const plans = [
      { items: [0, 2, 1], sprint: 'reserve' },
      { items: [0, 2, 1], sprint: 'always' },
      { items: [0, 1, 2], sprint: 'always' },
      { items: [0, 3, 2], sprint: 'danger' },
      { items: [0, 2, 1], sprint: 'reserve' },
      { items: [0, 2, 1], sprint: 'always' },
    ] as const;
    for (const [index, ch] of mini2dStory.chapters.entries()) {
      const plan = plans[index]!;
      const run = new MiniRun(mini2dConfig, 'ca-dau-tien', undefined, ch);
      run.step(1 / 30, { ...still, light: true });
      const travel = (target: { x: number; y: number }) => {
        const route = run.geometry.route(run.position, target);
        for (let i = 0; route.length && !run.result && i < 2400; i++) {
          while (route.length && miniDistance(run.position, route[0]!) < 5) route.shift();
          if (!route.length) break;
          const next = route[0]!,
            dx = next.x - run.position.x,
            dy = next.y - run.position.y;
          const distance = Math.hypot(dx, dy);
          const danger = run.ghosts.some((g) => g.state !== 'patrol');
          run.step(1 / 30, {
            ...still,
            x: dx / distance,
            y: dy / distance,
            sprint:
              plan.sprint === 'always' || danger || (plan.sprint === 'reserve' && run.stamina > 65),
          });
        }
        expect(miniDistance(run.position, target), ch.id).toBeLessThan(20);
      };
      for (const i of plan.items) {
        travel(run.loot[i]!.position);
        run.interact();
      }
      expect(run.bag, ch.id).toHaveLength(3);
      travel(ch.operation.position);
      run.interact();
      tick(run, ch.operation.seconds + 0.05);
      expect(run.linked, ch.id).toBe(true);
      travel(mini2dConfig.map.exit);
      run.interact();
      tick(run, 2);
      expect(run.result?.outcome, ch.id).toBe('success');
    }
  });
  it('keeps every operation reachable, with a walkable return inside its escape budget, and prioritizes linking over spare loot', () => {
    for (const ch of mini2dStory.chapters) {
      const geo = new MiniGeometry(mini2dConfig);
      const route = geo.route(ch.operation.position, mini2dConfig.map.exit);
      expect(geo.fits(ch.operation.position, mini2dConfig.radius)).toBe(true);
      expect(route.length).toBeGreaterThan(0);
      let previous = ch.operation.position,
        distance = 0;
      for (const p of route) {
        distance += miniDistance(previous, p);
        previous = p;
      }
      expect(
        distance / (mini2dConfig.walkSpeed * mini2dConfig.heavySpeedFactor) +
          mini2dConfig.extractionSeconds,
      ).toBeLessThan(ch.operation.escapeSeconds);
      const run = new MiniRun(mini2dConfig, ch.id, undefined, ch);
      fill(run);
      run.position = { ...ch.operation.position };
      expect(run.prompt()?.action).toBe('link');
    }
    const bad = structuredClone(mini2dStory);
    expect(
      mini2dStorySchema.safeParse({
        ...bad,
        chapters: bad.chapters.map((ch) => ({
          ...ch,
          operation: { ...ch.operation, escapeSeconds: 0 },
        })),
      }).success,
    ).toBe(false);
  });
});
