import type {
  MiniAction,
  MiniConfig,
  MiniNotice,
  MiniOutcome,
  MiniPoint,
  MiniResult,
  MiniView,
  MiniStoryChapter,
} from '@da-hanh/shared';
import { MiniGeometry, miniDistance, miniInside, type MiniWorldPort } from './geometry.js';
export interface MiniIntent {
  x: number;
  y: number;
  sprint: boolean;
  interact: boolean;
  light: boolean;
  drop: boolean;
}
export interface MiniLoot {
  readonly id: string;
  readonly definition: MiniConfig['relics'][number];
  position: MiniPoint;
  custody: 'world' | 'bag' | 'extracted' | 'lost';
}
export interface MiniGhost {
  readonly definition: MiniConfig['ghosts'][number];
  position: MiniPoint;
  previous: MiniPoint;
  state: 'patrol' | 'alert' | 'chase';
  patrol: number;
  warning: number;
  memory: number;
  target: MiniPoint;
  route: MiniPoint[];
  repath: number;
}
export class MiniRun {
  readonly geometry: MiniGeometry;
  position: MiniPoint;
  previous: MiniPoint;
  readonly loot: MiniLoot[];
  readonly ghosts: MiniGhost[];
  hp: number;
  stamina = 100;
  elapsed = 0;
  light = true;
  hidden = false;
  hideLeft = 0;
  extraction = 0;
  early = false;
  notice: MiniNotice = 'ready';
  event = 0;
  result: MiniResult | null = null;
  facing = 0;
  moving = false;
  travelled = 0;
  grace = 0;
  linkProgress = 0;
  linked = false;
  escapeDeadline: number | null = null;
  private linkOrigin: MiniPoint | null = null;
  private extractionOrigin: MiniPoint | null = null;
  constructor(
    readonly config: MiniConfig,
    readonly seed: string,
    readonly world: MiniWorldPort = new MiniGeometry(config),
    readonly mission?: Pick<MiniStoryChapter, 'id' | 'requiredRelic' | 'operation'>,
  ) {
    this.geometry = new MiniGeometry(config);
    this.position = { ...config.map.spawn };
    this.previous = { ...this.position };
    this.hp = config.health;
    let hash = 13;
    for (const c of seed) hash = (Math.imul(hash, 31) + c.charCodeAt(0)) >>> 0;
    this.loot = config.relics.map((definition, i) => ({
      id: `relic-${i}`,
      definition,
      position: { ...definition.position },
      custody: 'world',
    }));
    this.ghosts = config.ghosts.map((definition, i) => {
      const patrol = (hash + i) % definition.patrol.length,
        position = { ...definition.patrol[patrol]! };
      return {
        definition,
        position,
        previous: { ...position },
        state: 'patrol',
        patrol,
        warning: 0,
        memory: 0,
        target: { ...position },
        route: [],
        repath: 0,
      };
    });
    if (!world.fits(this.position, config.radius)) throw new Error('Invalid mini-game spawn');
    for (const item of this.loot)
      if (!world.fits(item.position, config.radius))
        throw new Error('Blocked mini-game relic: ' + item.id);
    if (
      mission &&
      (!world.fits(mission.operation.position, config.radius) ||
        !this.geometry.route(this.position, mission.operation.position).length)
    )
      throw new Error('Unreachable mini-game operation');
  }
  get bag(): MiniLoot[] {
    return this.loot.filter((i) => i.custody === 'bag');
  }
  private emit(notice: MiniNotice) {
    this.notice = notice;
    this.event++;
  }
  private get cargoReady(): boolean {
    return (
      this.bag.length >= this.config.slots &&
      (!this.mission || this.bag.some((i) => i.definition.kind === this.mission!.requiredRelic))
    );
  }
  private get successReady(): boolean {
    return this.cargoReady && (!this.mission || this.linked);
  }
  canSee(g: MiniGhost): boolean {
    if (this.hidden || miniInside(this.position, this.config.map.safe)) return false;
    const bright = this.light || this.bag.some((i) => i.definition.behavior === 'glow');
    return (
      miniDistance(g.position, this.position) <
        g.definition.sight *
          (g.definition.kind === 'lantern' && bright ? this.config.lanternLightFactor : 1) &&
      this.world.clearLine(g.position, this.position)
    );
  }
  prompt(): { action: MiniAction; id: string } | null {
    if (this.result) return null;
    if (this.hidden) return { action: 'unhide', id: 'hidden' };
    const near = (p: MiniPoint) =>
      miniDistance(this.position, p) <= this.config.reach && this.world.clearLine(this.position, p);
    if (this.mission && !this.linked && this.cargoReady && near(this.mission.operation.position))
      return { action: 'link', id: this.mission.id };
    const loot = this.loot
      .filter((i) => i.custody === 'world' && near(i.position))
      .sort(
        (a, b) => miniDistance(this.position, a.position) - miniDistance(this.position, b.position),
      )[0];
    if (loot) return { action: 'collect', id: loot.id };
    if (this.mission && !this.linked && near(this.mission.operation.position))
      return { action: 'link', id: this.mission.id };
    if (miniDistance(this.position, this.config.map.exit) < this.config.reach * 1.25)
      return { action: 'extract', id: 'exit' };
    const hide = this.config.map.hiding.find(near);
    return hide ? { action: 'hide', id: hide.id } : null;
  }
  interact(): void {
    if (this.result || this.extractionOrigin || this.linkOrigin) return;
    const prompt = this.prompt();
    if (!prompt) return;
    if (prompt.action === 'collect') {
      if (this.bag.length >= this.config.slots) {
        this.emit('full');
        return;
      }
      this.loot.find((i) => i.id === prompt.id)!.custody = 'bag';
      this.emit('collected');
    } else if (prompt.action === 'link') {
      if (!this.cargoReady) {
        this.emit('needCargo');
        return;
      }
      this.linkOrigin = { ...this.position };
      this.linkProgress = 0;
      this.emit('linking');
    } else if (prompt.action === 'unhide') {
      this.hidden = false;
      this.hideLeft = 0;
      this.emit('exposed');
    } else if (prompt.action === 'hide') {
      if (this.ghosts.some((g) => this.elapsed >= g.definition.wake && this.canSee(g))) {
        this.emit('seen');
        return;
      }
      this.hidden = true;
      this.hideLeft = this.config.hideSeconds;
      this.emit('hidden');
    } else if (!this.successReady) {
      this.early = true;
      this.emit('early');
    } else this.startExtraction();
  }
  confirmEarly(value: boolean): void {
    if (this.result || !this.early) return;
    this.early = false;
    if (value && this.prompt()?.action === 'extract') this.startExtraction();
  }
  private startExtraction() {
    this.early = false;
    this.extractionOrigin = { ...this.position };
    this.extraction = 0;
    this.emit('extracting');
  }
  drop(id = this.bag.at(-1)?.id): void {
    if (this.result || this.hidden || this.extractionOrigin || this.linkOrigin) return;
    const item = this.bag.find((i) => i.id === id);
    if (!item) return;
    item.custody = 'world';
    item.position = { ...this.position };
    this.emit('dropped');
  }
  step(dt: number, input: MiniIntent): void {
    if (this.result || !Number.isFinite(dt) || dt <= 0 || dt > 0.1) return;
    this.elapsed = Math.min(this.config.seconds, this.elapsed + dt);
    this.previous = { ...this.position };
    if (this.elapsed + 1e-8 >= Math.min(this.config.seconds, this.escapeDeadline ?? Infinity)) {
      this.finish('timeout');
      return;
    }
    this.grace = Math.max(0, this.grace - dt);
    if (input.light && !this.hidden) {
      this.light = !this.light;
      this.emit(this.light ? 'lightOn' : 'lightOff');
    }
    if (input.drop) this.drop();
    if (input.interact) this.interact();
    if (this.hidden) {
      this.hideLeft = Math.max(0, this.hideLeft - dt);
      if (this.hideLeft === 0) {
        this.hidden = false;
        this.emit('exposed');
      }
    }
    const x = Number.isFinite(input.x) ? Math.max(-1, Math.min(1, input.x)) : 0,
      y = Number.isFinite(input.y) ? Math.max(-1, Math.min(1, input.y)) : 0;
    const length = Math.hypot(x, y),
      run = input.sprint && this.stamina > 1 && length > 0;
    let speed = run ? this.config.sprintSpeed : this.config.walkSpeed;
    if (this.bag.some((i) => i.definition.behavior === 'heavy'))
      speed *= this.config.heavySpeedFactor;
    if (length > 0 && !this.hidden) {
      const before = this.position;
      this.position = this.world.move(
        before,
        { x: (x / Math.max(1, length)) * speed * dt, y: (y / Math.max(1, length)) * speed * dt },
        this.config.radius,
      );
      const distance = miniDistance(before, this.position);
      this.moving = distance > 0.01;
      this.travelled += distance;
      if (this.moving) this.facing = Math.abs(x) > Math.abs(y) ? (x > 0 ? 1 : 3) : y < 0 ? 2 : 0;
    } else this.moving = false;
    this.stamina = Math.max(
      0,
      Math.min(
        100,
        this.stamina +
          (run && this.moving ? -this.config.staminaDrain : this.config.staminaRegen) * dt,
      ),
    );
    if (this.extractionOrigin && miniDistance(this.extractionOrigin, this.position) > 3) {
      this.extractionOrigin = null;
      this.extraction = 0;
    }
    if (this.linkOrigin && miniDistance(this.linkOrigin, this.position) > 3) this.cancelLink();
    for (const ghost of this.ghosts) this.updateGhost(ghost, dt, run && this.moving);
    if (this.result) return;
    if (this.linkOrigin && this.mission) {
      this.linkProgress = Math.min(1, this.linkProgress + dt / this.mission.operation.seconds);
      if (this.linkProgress >= 1) {
        this.linked = true;
        this.linkOrigin = null;
        this.escapeDeadline = Math.min(
          this.config.seconds,
          this.elapsed + this.mission.operation.escapeSeconds,
        );
        for (const g of this.ghosts) {
          g.state = 'alert';
          g.warning = this.mission.operation.warningSeconds;
          g.memory = this.mission.operation.escapeSeconds;
          g.target = { ...this.mission.operation.position };
          g.route = [];
          g.repath = 0;
        }
        this.emit('escape');
      }
    }
    if (this.extractionOrigin) {
      this.extraction += dt / this.config.extractionSeconds;
      if (this.extraction >= 1) this.finish(this.successReady ? 'success' : 'withdrawn');
    }
  }
  private cancelLink() {
    if (!this.linkOrigin) return;
    this.linkOrigin = null;
    this.linkProgress = 0;
    this.emit('linkInterrupted');
  }
  private updateGhost(g: MiniGhost, dt: number, running: boolean): void {
    g.previous = { ...g.position };
    if ((!this.linked && this.elapsed < g.definition.wake) || this.result) return;
    const distance = miniDistance(g.position, this.position);
    const noisy =
      running || (this.moving && this.bag.some((i) => i.definition.behavior === 'noise'));
    const sensed =
      this.canSee(g) ||
      (!this.hidden &&
        !miniInside(this.position, this.config.map.safe) &&
        noisy &&
        distance < g.definition.hearing);
    if (sensed) {
      g.memory = g.definition.memory;
      g.target = { ...this.position };
      if (g.state === 'patrol') {
        g.state = 'alert';
        g.warning = g.definition.warning;
        g.route = [];
        this.emit('alert');
      }
    } else g.memory = Math.max(0, g.memory - dt);
    if (g.state === 'alert') {
      g.warning -= dt;
      if (g.warning <= 0) g.state = g.memory > 0 ? 'chase' : 'patrol';
      return;
    }
    if (g.state === 'chase' && g.memory === 0) {
      g.state = 'patrol';
      g.route = [];
      g.repath = 0;
    }
    if (g.state === 'patrol') {
      if (miniDistance(g.position, g.definition.patrol[g.patrol]!) < 12)
        g.patrol = (g.patrol + 1) % g.definition.patrol.length;
      g.target = g.definition.patrol[g.patrol]!;
    }
    g.repath -= dt;
    if (g.repath <= 0 || g.route.length === 0) {
      g.route = this.geometry.route(g.position, g.target);
      g.repath = 0.45;
    }
    while (g.route.length && miniDistance(g.position, g.route[0]!) < 6) g.route.shift();
    const next = g.route[0];
    if (next) {
      const dx = next.x - g.position.x,
        dy = next.y - g.position.y,
        d = Math.hypot(dx, dy),
        step = Math.min(
          d,
          (g.state === 'chase'
            ? g.definition.chaseSpeed * (this.linked ? this.mission!.operation.chaseSpeedFactor : 1)
            : g.definition.speed) * dt,
        );
      const moved = this.world.move(
        g.position,
        { x: (dx / d) * step, y: (dy / d) * step },
        this.config.radius,
      );
      if (!miniInside(moved, this.config.map.safe)) g.position = moved;
    }
    if (
      g.state === 'chase' &&
      !miniInside(this.position, this.config.map.safe) &&
      !this.hidden &&
      this.grace === 0 &&
      miniDistance(g.position, this.position) < this.config.radius * 2 + 6 &&
      this.world.clearLine(g.position, this.position)
    ) {
      this.hp--;
      this.cancelLink();
      this.grace = this.config.damageGrace;
      this.extractionOrigin = null;
      this.extraction = 0;
      this.emit('hit');
      if (this.hp <= 0) this.finish('caught');
    }
  }
  finish(outcome: MiniOutcome): void {
    if (this.result) return;
    const recovered = outcome === 'success' || outcome === 'withdrawn',
      bag = this.bag;
    this.result = Object.freeze({
      outcome,
      seed: this.seed,
      seconds: this.elapsed,
      value: recovered ? bag.reduce((v, i) => v + i.definition.value, 0) : 0,
      items: Object.freeze(recovered ? bag.map((i) => i.definition.kind) : []),
    });
    for (const item of this.loot)
      if (item.custody === 'bag') item.custody = recovered ? 'extracted' : 'lost';
    this.moving = false;
  }
  snapshot(): MiniView {
    return {
      elapsed: this.elapsed,
      remaining: Math.max(
        0,
        Math.min(this.config.seconds, this.escapeDeadline ?? Infinity) - this.elapsed,
      ),
      hp: this.hp,
      stamina: this.stamina,
      light: this.light,
      hidden: this.hidden,
      hideLeft: this.hideLeft,
      bag: this.bag.map((i) => ({ id: i.id, kind: i.definition.kind, value: i.definition.value })),
      position: { ...this.position },
      prompt: this.prompt()?.action ?? null,
      notice: this.notice,
      event: this.event,
      extraction: this.extraction,
      early: this.early,
      danger: this.ghosts.some((g) => g.state !== 'patrol'),
      operation: this.mission
        ? {
            phase: this.linked ? 'escape' : this.linkOrigin ? 'linking' : 'search',
            progress: this.linkProgress,
            remaining:
              this.escapeDeadline === null ? null : Math.max(0, this.escapeDeadline - this.elapsed),
          }
        : null,
      result: this.result,
    };
  }
}
