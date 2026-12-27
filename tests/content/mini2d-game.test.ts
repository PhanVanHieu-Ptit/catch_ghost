import { describe, it, expect } from 'vitest';
import { mini2dConfig } from '../../packages/content/src/mini2d.js';
import { MiniRun, type MiniIntent } from '../../packages/game-core/src/mini2d/run.js';
import { MiniGeometry, miniDistance } from '../../packages/game-core/src/mini2d/geometry.js';
import type { MiniConfig, MiniPoint } from '../../packages/shared/src/index.js';
const still: MiniIntent = { x: 0, y: 0, sprint: false, interact: false, light: false, drop: false };
const quiet: MiniConfig = {
  ...mini2dConfig,
  ghosts: mini2dConfig.ghosts.map((g) => ({ ...g, wake: 999 })),
};
const at = (run: MiniRun, p: MiniPoint) => {
  run.position = { ...p };
  run.previous = { ...p };
};
function tick(run: MiniRun, seconds: number, input = still) {
  for (let i = 0; i < Math.ceil(seconds * 30); i++) run.step(1 / 30, input);
}
function fill(run: MiniRun) {
  for (const item of run.loot.slice(0, run.config.slots)) {
    at(run, item.position);
    run.interact();
  }
}
describe('2D solo game rules', () => {
  it('keeps all relics, hide spots and patrols reachable from the actual porch, with a route home', () => {
    const world = new MiniGeometry(mini2dConfig);
    for (const p of [
      ...mini2dConfig.relics.map((r) => r.position),
      ...mini2dConfig.map.hiding,
      ...mini2dConfig.ghosts.flatMap((g) => g.patrol),
    ]) {
      expect(world.fits(p, mini2dConfig.radius)).toBe(true);
      expect(world.route(mini2dConfig.map.spawn, p).length).toBeGreaterThan(0);
      expect(world.route(p, mini2dConfig.map.exit).length).toBeGreaterThan(0);
    }
    expect(world.clearLine({ x: 620, y: 410 }, { x: 800, y: 410 })).toBe(false);
  });
  it('normalizes diagonal movement, blocks walls, bounds stamina and ignores invalid elapsed time', () => {
    const a = new MiniRun(quiet, 'test'),
      b = new MiniRun(quiet, 'test');
    at(a, { x: 790, y: 800 });
    at(b, { x: 790, y: 800 });
    a.step(0.05, { ...still, x: 1 });
    b.step(0.05, { ...still, x: 1, y: 1 });
    expect(miniDistance(a.position, { x: 790, y: 800 })).toBeCloseTo(
      miniDistance(b.position, { x: 790, y: 800 }),
    );
    at(a, { x: 800, y: 450 });
    tick(a, 2, { ...still, x: -1 });
    expect(a.position.x).toBeGreaterThan(700 + quiet.radius - 1);
    tick(a, 5, { ...still, x: 1, sprint: true });
    expect(a.stamina).toBeGreaterThanOrEqual(0);
    expect(a.stamina).toBeLessThanOrEqual(100);
    const elapsed = a.elapsed;
    a.step(Infinity, still);
    a.step(-1, still);
    expect(a.elapsed).toBe(elapsed);
  });
  it('revalidates LOS, custody and capacity, and allows recovering a drop at the exit', () => {
    const run = new MiniRun(quiet, 'test');
    fill(run);
    expect(run.bag).toHaveLength(3);
    at(run, run.loot[3]!.position);
    run.interact();
    expect(run.notice).toBe('full');
    expect(run.bag).toHaveLength(3);
    at(run, quiet.map.exit);
    const id = run.bag[0]!.id;
    run.drop(id);
    expect(run.loot.filter((i) => i.id === id)).toHaveLength(1);
    expect(run.bag).toHaveLength(2);
    run.interact();
    expect(run.bag).toHaveLength(3);
    expect(run.loot.find((i) => i.id === id)!.custody).toBe('bag');
    run.interact();
    tick(run, 2);
    expect(run.result?.outcome).toBe('success');
  });
  it('commits one frozen result, recovers only carried cargo, and never changes a terminal run', () => {
    const run = new MiniRun(quiet, 'test');
    fill(run);
    at(run, quiet.map.exit);
    run.interact();
    tick(run, 2);
    const result = run.result;
    expect(result?.items).toHaveLength(3);
    expect(result?.value).toBe(105);
    expect(Object.isFrozen(result)).toBe(true);
    expect(Object.isFrozen(result?.items)).toBe(true);
    run.finish('caught');
    run.interact();
    run.drop();
    tick(run, 5);
    expect(run.result).toBe(result);
    expect(run.bag).toHaveLength(0);
  });
  it('requires early-return confirmation and cancels extraction when moving away', () => {
    const run = new MiniRun(quiet, 'test');
    run.interact();
    expect(run.early).toBe(true);
    tick(run, 2);
    expect(run.result).toBeNull();
    run.confirmEarly(false);
    expect(run.early).toBe(false);
    run.interact();
    run.confirmEarly(true);
    run.step(0.05, { ...still, x: 1 });
    tick(run, 2);
    expect(run.result).toBeNull();
    at(run, quiet.map.exit);
    run.interact();
    run.confirmEarly(true);
    tick(run, 2);
    expect(run.result?.outcome).toBe('withdrawn');
    expect(run.result?.value).toBe(0);
  });
  it('expires before collection or extraction can commit at the deadline', () => {
    const run = new MiniRun(quiet, 'test');
    at(run, run.loot[0]!.position);
    run.elapsed = quiet.seconds - 0.01;
    run.step(1 / 30, { ...still, interact: true });
    expect(run.result?.outcome).toBe('timeout');
    expect(run.result?.items).toHaveLength(0);
    expect(run.loot[0]!.custody).toBe('world');
  });
  it('rejects hiding while seen, keeps hidden actors still, and expires the hiding lease', () => {
    const run = new MiniRun(quiet, 'test');
    at(run, quiet.map.hiding[0]!);
    run.interact();
    expect(run.hidden).toBe(true);
    const p = { ...run.position };
    run.step(0.05, { ...still, x: 1, light: true, drop: true });
    expect(run.position).toEqual(p);
    expect(run.light).toBe(true);
    tick(run, quiet.hideSeconds);
    expect(run.hidden).toBe(false);
    expect(run.notice).toBe('exposed');
    const seen = new MiniRun(mini2dConfig, 'test');
    at(seen, mini2dConfig.map.hiding[0]!);
    seen.elapsed = 30;
    seen.ghosts[0]!.position = { x: 380, y: 312 };
    seen.interact();
    expect(seen.hidden).toBe(false);
    expect(seen.notice).toBe('seen');
  });
  it('telegraphs pursuit and gives damage priority over an extraction commit', () => {
    const config = { ...mini2dConfig, map: { ...mini2dConfig.map, exit: { x: 795, y: 575 } } };
    const run = new MiniRun(config, 'test');
    fill(run);
    at(run, config.map.exit);
    run.elapsed = 30;
    run.hp = 1;
    run.interact();
    run.extraction = 0.999;
    const ghost = run.ghosts[0]!;
    ghost.position = { ...run.position };
    ghost.state = 'chase';
    ghost.memory = 3;
    run.step(1 / 30, still);
    expect(run.result?.outcome).toBe('caught');
    expect(run.result?.value).toBe(0);
    const alert = new MiniRun(mini2dConfig, 'test');
    at(alert, { x: 790, y: 575 });
    alert.elapsed = 30;
    alert.ghosts[0]!.position = { x: 810, y: 575 };
    alert.step(1 / 30, still);
    expect(alert.ghosts[0]!.state).toBe('alert');
    expect(alert.hp).toBe(mini2dConfig.health);
  });
  it('applies heavy cargo speed and lantern light attraction, and protects the porch boundary', () => {
    const cargoConfig = { ...quiet, heavySpeedFactor: 0.5 };
    const run = new MiniRun(cargoConfig, 'cargo');
    const cup = run.loot.find((item) => item.definition.behavior === 'heavy')!;
    at(run, cup.position);
    run.interact();
    at(run, { x: 790, y: 800 });
    run.step(0.05, { ...still, x: 1 });
    expect(run.position.x - 790).toBeCloseTo(quiet.walkSpeed * cargoConfig.heavySpeedFactor * 0.05);
    const light = new MiniRun(mini2dConfig, 'light');
    at(light, { x: 790, y: 575 });
    const lantern = light.ghosts.find((g) => g.definition.kind === 'lantern')!;
    lantern.position = { x: 790, y: 430 };
    light.light = false;
    expect(light.canSee(lantern)).toBe(false);
    light.light = true;
    expect(light.canSee(lantern)).toBe(true);
    at(light, { x: 640, y: 830 });
    light.elapsed = 30;
    lantern.position = { x: 660, y: 830 };
    lantern.state = 'chase';
    lantern.memory = 3;
    light.step(1 / 30, still);
    expect(light.hp).toBe(mini2dConfig.health);
  });
});
