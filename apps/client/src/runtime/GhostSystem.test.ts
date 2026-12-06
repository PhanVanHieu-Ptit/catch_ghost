import { describe, expect, it, vi } from 'vitest';
import { artifactCatalog, ghostCatalog } from '@da-hanh/content';
import type {
  GhostActor,
  GhostCaptureContext,
  GhostInstance,
  GhostStimulus,
  GhostWorld,
  NavigationGraph,
} from '@da-hanh/shared';
import {
  artifactGhostStimulus,
  ArtifactRegistry,
  ArtifactFactory,
  ArtifactBehaviorSystem,
  captureEligibility,
  GhostRegistry,
  GhostSystem,
  NavigationSystem,
  PerceptionSystem,
  roomPortalHops,
} from '@da-hanh/game-core';
const registry = new GhostRegistry(ghostCatalog),
  tuning = ghostCatalog.tuning;
const graph: NavigationGraph = {
  nodes: [
    { id: 'home', roomId: 'room', position: { x: 12, z: 0 } },
    { id: 'waypoint', roomId: 'room', position: { x: 12, z: 4 } },
  ],
  edges: [{ from: 'home', to: 'waypoint', cost: 4 }],
};
function fixture(id = 'ma-chuong') {
  let visible = false,
    clear = true,
    hops: number | null = 0,
    brightness = 1;
  const actor: GhostActor = {
    id: 'a',
    position: { x: 0, z: 0 },
    roomId: 'room',
    active: true,
    protected: false,
    light: 1,
    carryingArtifact: false,
    resonance: false,
  };
  const actors: GhostActor[] = [actor],
    stimuli: GhostStimulus[] = [];
  const definition = registry.require(id);
  let context: GhostCaptureContext = {
    actorId: 'a',
    active: true,
    freeHands: true,
    battery: 100,
    position: { x: 12, z: 1 },
    anchor: { x: 12, z: 0 },
    identifiedAs: id,
    evidence: definition.evidence.map((e) => e.code),
    recipe: definition.capture.recipe,
    frequency: definition.capture.frequency,
    capsuleAvailable: true,
    quietSeconds: 100,
    reflectionScanned: true,
    disguiseRevealed: true,
    lureExtinguished: true,
    light: 1,
    stableSeconds: 100,
  };
  const world: GhostWorld = {
    actors: () => actors,
    stimuli: () => stimuli,
    lineOfSight: () => visible,
    segmentClear: () => clear,
    portalHops: () => hops,
    roomAt: () => 'room',
    lightAt: () => brightness,
    captureContext: () => context,
    reserveCapture: vi.fn(() => true),
    releaseCapture: vi.fn(),
    sealCapture: vi.fn(() => true),
    effect: vi.fn(),
    damage: vi.fn(),
  };
  const system = new GhostSystem(registry, graph, world),
    ghost = system.spawn('g', id, 'home')!;
  return {
    system,
    ghost,
    world,
    actor,
    actors,
    stimuli,
    definition,
    visible: (v: boolean) => {
      visible = v;
    },
    clear: (v: boolean) => {
      clear = v;
    },
    hops: (v: number | null) => {
      hops = v;
    },
    brightness: (v: number) => {
      brightness = v;
    },
    context: () => context,
    patch: (p: Partial<GhostCaptureContext>) => {
      context = { ...context, ...p };
    },
    actorPatch: (p: Partial<GhostActor>) => {
      actors[0] = { ...actors[0]!, ...p };
    },
  };
}
function advance(s: GhostSystem, seconds: number, dt = 0.05) {
  for (let i = 0; i < Math.round(seconds / dt); i++) s.step(dt);
}
function observe(f: ReturnType<typeof fixture>, now = 0) {
  return new PerceptionSystem(tuning, f.world).sample(f.ghost, f.definition, now);
}

describe('PerceptionSystem', () => {
  it('requires LOS for both cone vision and close distance sensing', () => {
    const f = fixture();
    f.actorPatch({ position: { x: 12, z: 1 } });
    expect(observe(f).target).toBeNull();
    f.visible(true);
    expect(observe(f).target?.senses).toEqual(['vision', 'distance', 'light']);
  });
  it('rejects actors behind its cone except within bounded distance sensing', () => {
    const f = fixture();
    f.visible(true);
    f.actorPatch({ position: { x: 12, z: -4 } });
    expect(observe(f).target).toBeNull();
    f.actorPatch({ position: { x: 12, z: -1 } });
    expect(observe(f).target?.senses).toContain('distance');
  });
  it('uses target illumination to shorten sight range', () => {
    const f = fixture();
    f.visible(true);
    f.actorPatch({ position: { x: 12, z: 8 }, light: 0 });
    expect(observe(f).target).toBeNull();
    f.actorPatch({ light: 1 });
    expect(observe(f).target?.visible).toBe(true);
  });
  it('attenuates hearing through topology and rejects disconnected/future/stale events', () => {
    const f = fixture();
    f.stimuli.push({
      id: 'n',
      kind: 'noise',
      at: 0,
      position: { x: 12, z: 5 },
      roomId: 'other',
      radius: 4,
      strength: 1,
    });
    expect(observe(f).stimulus?.sense).toBe('hearing');
    f.hops(2);
    expect(observe(f).stimulus).toBeNull();
    f.hops(null);
    expect(observe(f).stimulus).toBeNull();
    f.hops(0);
    expect(observe(f, -1).stimulus).toBeNull();
    expect(observe(f, 7).stimulus).toBeNull();
  });
  it('Ma Chuông hears a noise outside another species hearing range', () => {
    const bell = fixture(),
      mirror = fixture('ke-trong-guong');
    for (const f of [bell, mirror])
      f.stimuli.push({
        id: 'n',
        kind: 'noise',
        at: 0,
        position: { x: 12, z: 6 },
        roomId: 'room',
        radius: 4,
        strength: 1,
      });
    expect(observe(bell).stimulus).not.toBeNull();
    expect(observe(mirror).stimulus).toBeNull();
  });
  it('never refreshes a hidden target location, flags or memory timestamp', () => {
    const f = fixture(),
      p = new PerceptionSystem(tuning, f.world);
    f.actorPatch({ position: { x: 12, z: 2 } });
    f.visible(true);
    f.ghost.perception = p.sample(f.ghost, f.definition, 0);
    f.visible(false);
    f.actorPatch({ position: { x: 99, z: 99 }, carryingArtifact: true, resonance: true });
    const hidden = p.sample(f.ghost, f.definition, 2).target;
    expect(hidden?.position).toEqual({ x: 12, z: 2 });
    expect(hidden?.at).toBe(0);
    expect(hidden?.visible).toBe(false);
    expect(p.sample(f.ghost, f.definition, 9).target).toBeNull();
  });
  it('owned noise records event position; anonymous artifact/anomaly cues never identify actors', () => {
    const f = fixture();
    f.stimuli.push({
      id: 'n',
      kind: 'noise',
      at: 0,
      position: { x: 12, z: 1 },
      roomId: 'room',
      radius: 8,
      strength: 1,
      ownerId: 'a',
    });
    expect(observe(f).target?.position).toEqual({ x: 12, z: 1 });
    f.stimuli[0] = { ...f.stimuli[0]!, kind: 'artifact' };
    expect(observe(f).target).toBeNull();
    expect(observe(f).stimulus?.sense).toBe('artifact');
    f.stimuli[0] = { ...f.stimuli[0]!, kind: 'anomaly' };
    expect(observe(f).stimulus?.sense).toBe('anomaly');
  });
  it('ignores spectators, downed and protected owners even when they emit noise', () => {
    const f = fixture();
    f.visible(true);
    f.actorPatch({ position: { x: 12, z: 1 }, active: false });
    f.stimuli.push({
      id: 'n',
      kind: 'noise',
      at: 0,
      position: { x: 12, z: 1 },
      roomId: 'room',
      radius: 8,
      strength: 1,
      ownerId: 'a',
    });
    expect(observe(f)).toEqual({ target: null, stimulus: null });
    f.actorPatch({ active: true, protected: true });
    expect(observe(f)).toEqual({ target: null, stimulus: null });
  });
  it('keeps deterministic target ties and hysteresis', () => {
    const f = fixture();
    f.visible(true);
    f.actorPatch({ position: { x: 12, z: 4 } });
    f.actors.push({ ...f.actors[0]!, id: 'b' });
    const p = new PerceptionSystem(tuning, f.world);
    f.ghost.perception = p.sample(f.ghost, f.definition, 0);
    expect(f.ghost.perception.target?.id).toBe('a');
    f.actors[1] = { ...f.actors[1]!, position: { x: 12, z: 3 } };
    expect(p.sample(f.ghost, f.definition, 1).target?.id).toBe('a');
  });
  it('detects light stimuli only through LOS, and respects per-species supernatural sensitivities', () => {
    const f = fixture('bong-suong');
    f.stimuli.push({
      id: 'l',
      kind: 'light',
      at: 0,
      position: { x: 12, z: 1 },
      roomId: 'room',
      radius: 5,
      strength: 1,
    });
    expect(observe(f).stimulus).toBeNull();
    f.visible(true);
    expect(observe(f).stimulus?.sense).toBe('light');
    const mimic = fixture('ma-gia-vat'),
      clock = fixture('ke-dao-gio');
    mimic.stimuli.push({
      id: 'r',
      kind: 'artifact',
      at: 0,
      position: { x: 12, z: 7 },
      roomId: 'room',
      radius: 5,
      strength: 1,
    });
    clock.stimuli.push({ ...mimic.stimuli[0]!, kind: 'anomaly' });
    expect(observe(mimic).stimulus?.sense).toBe('artifact');
    expect(observe(clock).stimulus?.sense).toBe('anomaly');
  });
});

describe('GhostSpawner and NavigationSystem', () => {
  it('rejects visible/near/blocked/missing sockets, duplicate IDs and respawn after capture', () => {
    const f = fixture();
    f.visible(true);
    expect(f.system.spawn('b', 'ma-chuong', 'waypoint')).toBeNull();
    f.visible(false);
    f.actorPatch({ position: { x: 12, z: 3 } });
    expect(f.system.spawn('b', 'ma-chuong', 'waypoint')).toBeNull();
    f.actorPatch({ position: { x: 0, z: 0 } });
    f.clear(false);
    expect(f.system.spawn('b', 'ma-chuong', 'waypoint')).toBeNull();
    f.clear(true);
    expect(f.system.spawn('b', 'ma-chuong', 'missing')).toBeNull();
    expect(f.system.spawn('g', 'ma-chuong', 'waypoint')).toBeNull();
    f.ghost.state = 'Captured';
    expect(f.system.spawn('g', 'ma-chuong', 'home')).toBeNull();
  });
  it('routes through open graph edges, stops when a door closes, and never warps', () => {
    let open = true;
    const nav = new NavigationSystem({
      graph,
      segmentClear: (a, b) => open && (a.x === b.x || a.z === b.z),
    });
    const route = nav.route({ x: 10, z: 0 }, { x: 12, z: 4 });
    expect(route).not.toBeNull();
    const move = nav.move({ x: 10, z: 0 }, route!, 1);
    expect(move.position).toEqual({ x: 11, z: 0 });
    open = false;
    expect(nav.move(move.position, move.path, 10)).toEqual({
      position: move.position,
      path: [],
      blocked: true,
    });
    expect(nav.route(move.position, { x: 12, z: 4 })).toBeNull();
  });
  it('counts portal hops without traversing disconnected rooms', () => {
    const c = [
      { fromRoom: 'a', toRoom: 'b' },
      { fromRoom: 'b', toRoom: 'c' },
      { fromRoom: 'c', toRoom: 'a' },
    ];
    expect(roomPortalHops(c, 'a', 'c')).toBe(1);
    expect(roomPortalHops(c, 'a', 'd')).toBeNull();
    expect(roomPortalHops(c, 'a', 'a')).toBe(0);
  });
});

describe('FSM, fairness and scheduling', () => {
  it('waits through spawn warning and visits Idle/Patrol without stimuli', () => {
    const f = fixture();
    f.system.wake('g');
    advance(f.system, 1.95);
    expect(f.ghost.state).toBe('Dormant');
    advance(f.system, 5);
    expect(f.system.events.some((e) => e.state === 'Idle')).toBe(true);
    expect(f.system.events.some((e) => e.state === 'Patrol')).toBe(true);
  });
  it('telegraphs chase and interaction, hits exactly once, and recovers', () => {
    const f = fixture();
    f.system.wake('g');
    advance(f.system, 3);
    f.visible(true);
    f.actorPatch({ position: { x: 12, z: 1 } });
    advance(f.system, 0.15);
    expect(f.ghost.state).toBe('Alert');
    const since = f.ghost.stateSince;
    advance(f.system, 1.3);
    expect(f.ghost.state).toBe('Alert');
    expect(f.world.damage).not.toHaveBeenCalled();
    advance(f.system, 2);
    expect(f.system.events.find((e) => e.state === 'Chase')!.at - since).toBeGreaterThanOrEqual(
      1.49,
    );
    expect(f.world.damage).toHaveBeenCalledTimes(1);
    expect(f.ghost.state).toBe('Retreat');
  });
  it('revalidates LOS after windup; a closed wall makes the attack miss', () => {
    const f = fixture();
    f.system.wake('g');
    advance(f.system, 3);
    f.visible(true);
    f.actorPatch({ position: { x: 12, z: 1 } });
    for (let i = 0; i < 100 && f.ghost.state !== 'Interact'; i++) f.system.step(0.05);
    expect(f.ghost.state).toBe('Interact');
    f.visible(false);
    advance(f.system, 1.6);
    expect(f.world.damage).not.toHaveBeenCalled();
    expect(f.system.events.some((e) => e.type === 'miss')).toBe(true);
  });
  it('does not hit a protected, downed or fleeing actor at the end of windup', () => {
    for (const patch of [
      { active: false },
      { protected: true },
      { position: { x: 100, z: 100 } },
    ]) {
      const f = fixture();
      f.system.wake('g');
      advance(f.system, 3);
      f.visible(true);
      f.actorPatch({ position: { x: 12, z: 1 } });
      for (let i = 0; i < 100 && f.ghost.state !== 'Interact'; i++) f.system.step(0.05);
      f.actorPatch(patch);
      advance(f.system, 1.6);
      expect(f.world.damage).not.toHaveBeenCalled();
    }
  });
  it('investigates anonymous cues and expires memory without tracking a hidden actor', () => {
    const f = fixture();
    f.system.wake('g');
    advance(f.system, 3);
    f.stimuli.push({
      id: 'n',
      kind: 'artifact',
      position: { x: 12, z: 3 },
      roomId: 'room',
      at: f.system.time,
      radius: 10,
      strength: 1,
    });
    advance(f.system, 0.2);
    expect(f.ghost.state).toBe('Investigate');
    expect(f.ghost.perception.target).toBeNull();
    advance(f.system, 10);
    expect(f.ghost.perception.stimulus).toBeNull();
    expect(f.system.events.some((e) => e.reason === 'investigation-expired')).toBe(true);
  });
  it('uses lower think frequency at distance while keeping motion speed timestep based', () => {
    const near = fixture(),
      far = fixture();
    for (const f of [near, far]) {
      f.system.wake('g');
      advance(f.system, 3);
    }
    far.actorPatch({ position: { x: 100, z: 100 } });
    const n = near.ghost.thinkCount,
      d = far.ghost.thinkCount;
    advance(near.system, 5);
    advance(far.system, 5);
    expect(near.ghost.thinkCount - n).toBeGreaterThan(far.ghost.thinkCount - d);
    expect(far.ghost.updateInterval).toBeGreaterThanOrEqual(tuning.farInterval);
  });
  it.each(ghostCatalog.ghosts.map((g) => g.id))(
    'executes %s ability with a warning and expires its lease',
    (id) => {
      const f = fixture(id);
      f.system.wake('g');
      advance(f.system, 13);
      const ability = f.system.events.find((e) => e.type === 'ability');
      expect(ability?.reason).toBe(f.definition.ability);
      const warning = f.system.events
        .filter((e) => e.type === 'warning' && e.reason === 'windup')
        .find((e) => e.at < ability!.at)!;
      expect(ability!.at - warning.at).toBeGreaterThanOrEqual(tuning.windupSeconds - 1e-8);
      expect(f.world.effect).toHaveBeenCalled();
      f.system.dispose();
      expect(f.system.effects.size).toBe(0);
    },
  );
  it('cleans leases and reservations once, stops after dispose and rejects invalid dt', () => {
    const f = fixture();
    expect(() => f.system.step(NaN)).toThrow();
    expect(() => f.system.step(0.2)).toThrow();
    f.system.wake('g');
    advance(f.system, 3);
    f.visible(true);
    expect(f.system.startCapture('g', 'a')).toBe(true);
    f.system.dispose();
    f.system.dispose();
    expect(f.world.releaseCapture).toHaveBeenCalledTimes(1);
    const time = f.system.time;
    f.system.step(0.05);
    expect(f.system.time).toBe(time);
  });
});

describe('anchor release and effect interaction fairness', () => {
  it('cancels a windup held by an anchor instead of hitting immediately after release', () => {
    const f = fixture();
    f.system.wake('g');
    advance(f.system, 3);
    f.visible(true);
    f.actorPatch({ position: { x: 12, z: 1 } });
    for (let i = 0; i < 100 && f.ghost.state !== 'Interact'; i++) f.system.step(0.05);
    expect(f.system.startCapture('g', 'a')).toBe(true);
    advance(f.system, 2);
    expect(f.world.damage).not.toHaveBeenCalled();
    f.system.stopCapture('g', 'a');
    f.system.step(0.05);
    expect(f.ghost.state).toBe('Retreat');
    expect(f.world.damage).not.toHaveBeenCalled();
    advance(f.system, 3);
    expect(f.world.damage).not.toHaveBeenCalled();
  });
  it('requires an active nearby actor and LOS to extinguish the real lure lease', () => {
    const f = fixture('den-lac');
    f.system.wake('g');
    advance(f.system, 8);
    const effect = [...f.system.effects.values()][0]!;
    expect(effect.ability).toBe('lureLight');
    expect(f.system.extinguishLure(effect.id, 'a')).toBe(false);
    f.visible(true);
    f.actorPatch({ position: effect.position });
    expect(f.system.extinguishLure(effect.id, 'a')).toBe(true);
    expect(f.system.effects.size).toBe(0);
    expect(f.system.extinguishLure(effect.id, 'a')).toBe(false);
  });
  it('times out an unreachable investigation at the current valid position, without warp', () => {
    const f = fixture();
    f.system.wake('g');
    advance(f.system, 3);
    f.clear(false);
    f.stimuli.push({
      id: 'blocked',
      kind: 'artifact',
      at: f.system.time,
      position: { x: 20, z: 0 },
      roomId: 'room',
      radius: 20,
      strength: 1,
    });
    const before = { ...f.ghost.position };
    advance(f.system, 7);
    expect(f.ghost.position).toEqual(before);
    expect(f.system.events.some((e) => e.reason === 'navigation-unreachable')).toBe(true);
  });
});

describe('capture eligibility and custody', () => {
  it.each(ghostCatalog.ghosts.map((g) => g.id))(
    'requires %s species counterplay independently of equipment',
    (id) => {
      const f = fixture(id);
      f.visible(true);
      f.ghost.state = 'Idle';
      const invalid = {
        quiet: { quietSeconds: 0 },
        reflectionScanned: { reflectionScanned: false },
        disguiseRevealed: { disguiseRevealed: false },
        lureExtinguished: { lureExtinguished: false },
        illuminated: { light: 0 },
        environmentStable: { stableSeconds: 0 },
      }[f.definition.capture.condition];
      expect(f.system.eligibility('g', 'a')).toBeNull();
      f.patch(invalid);
      expect(f.system.eligibility('g', 'a')).toBe(f.definition.capture.condition);
    },
  );
  it.each([
    [{ active: false }, 'actor'],
    [{ freeHands: false }, 'hands'],
    [{ battery: NaN }, 'battery'],
    [{ capsuleAvailable: false }, 'capsule'],
    [{ evidence: [] }, 'evidence'],
    [{ identifiedAs: 'wrong' }, 'identity'],
    [{ recipe: 'wrong' }, 'recipe'],
    [{ frequency: NaN }, 'frequency'],
    [{ anchor: null }, 'anchor'],
    [{ position: { x: 100, z: 100 } }, 'range'],
    [{ anchor: { x: NaN, z: 0 } }, 'anchor'],
  ] as const)('rejects invalid equipment/notebook facts %j', (patch, reason) => {
    const f = fixture();
    f.ghost.state = 'Idle';
    f.visible(true);
    f.patch(patch);
    expect(f.system.eligibility('g', 'a')).toBe(reason);
  });
  it('uses inclusive frequency tolerance, unique evidence types and LOS', () => {
    const f = fixture();
    f.ghost.state = 'Idle';
    f.visible(true);
    f.patch({ frequency: f.definition.capture.frequency + tuning.frequencyTolerance });
    expect(f.system.eligibility('g', 'a')).toBeNull();
    f.patch({ evidence: [f.definition.evidence[0]!.code, f.definition.evidence[0]!.code] });
    expect(f.system.eligibility('g', 'a')).toBe('evidence');
    f.patch({ evidence: f.definition.evidence.map((e) => e.code) });
    f.visible(false);
    expect(f.system.eligibility('g', 'a')).toBe('los');
  });
  it.each([1 / 30, 1 / 60, 1 / 120])(
    'captures once through Weakened/Capturable at fixed dt %f',
    (dt) => {
      const f = fixture();
      f.ghost.state = 'Idle';
      f.visible(true);
      expect(f.system.startCapture('g', 'a')).toBe(true);
      advance(f.system, 9, dt);
      expect(f.ghost.state).toBe('Captured');
      expect(f.world.sealCapture).toHaveBeenCalledTimes(1);
      expect(f.system.events.some((e) => e.state === 'Weakened')).toBe(true);
      expect(f.system.events.some((e) => e.state === 'Capturable')).toBe(true);
      expect(f.world.damage).not.toHaveBeenCalled();
      expect(f.system.startCapture('g', 'a')).toBe(false);
      advance(f.system, 10, dt);
      expect(f.world.sealCapture).toHaveBeenCalledTimes(1);
    },
  );
  it('invalid grace grants no gain; sustained invalidity releases reservation and decays', () => {
    const f = fixture();
    f.ghost.state = 'Idle';
    f.visible(true);
    f.system.startCapture('g', 'a');
    advance(f.system, 4);
    const coherence = f.ghost.coherence;
    f.patch({ battery: 0 });
    advance(f.system, 0.25);
    expect(f.ghost.coherence).toBe(coherence);
    expect(f.world.releaseCapture).not.toHaveBeenCalled();
    advance(f.system, 2);
    expect(f.world.releaseCapture).toHaveBeenCalledTimes(1);
    expect(f.ghost.coherence).toBeLessThan(coherence);
    expect(f.ghost.state).toBe('Retreat');
  });
  it('keeps world custody on failed seal and rejects concurrent actors', () => {
    const f = fixture();
    f.ghost.state = 'Idle';
    f.visible(true);
    vi.mocked(f.world.sealCapture).mockReturnValue(false);
    f.system.startCapture('g', 'a');
    expect(f.system.eligibility('g', 'b')).toBe('busy');
    advance(f.system, 9);
    expect(f.ghost.state).toBe('Capturable');
    expect(f.system.events.some((e) => e.type === 'captured')).toBe(false);
    vi.mocked(f.world.sealCapture).mockReturnValue(true);
    f.system.step(0.05);
    expect(f.ghost.state).toBe('Captured');
  });
  it('pure eligibility rejects terminal and dormant states', () => {
    const f = fixture();
    expect(captureEligibility(f.ghost, f.definition, f.context(), tuning, f.world)).toBe('dormant');
    const terminal: GhostInstance = { ...f.ghost, state: 'Captured' };
    expect(captureEligibility(terminal, f.definition, f.context(), tuning, f.world)).toBe(
      'captured',
    );
  });
});

it('a real leased artifact attraction reaches perception as a location cue without disclosing its carrier', () => {
  const f = fixture('ma-gia-vat');
  const source = artifactCatalog.artifacts.find((a) =>
    a.behaviors.some((b) => b.type === 'attractSpirit'),
  )!;
  const factory = new ArtifactFactory(new ArtifactRegistry(artifactCatalog), 'ghost-bridge');
  const artifact = factory.create(source.id, 'socket', { x: 12, y: 0.5, z: 2 });
  const behaviors = new ArtifactBehaviorSystem(
    factory,
    {
      move: () => false,
      weight: () => {},
      effect: (effect, active) => {
        if (!active || effect.behavior.type !== 'attractSpirit') return;
        const stimulus = artifactGhostStimulus(effect, artifact.position, 'room');
        if (stimulus) f.stimuli.push(stimulus);
      },
    },
    'ghost-bridge',
  );
  for (let i = 0; i < 2400 && !f.stimuli.length; i++) behaviors.step(0.05);
  expect(f.stimuli.length).toBeGreaterThan(0);
  const perceived = observe(f, behaviors.time);
  expect(perceived.stimulus?.sense).toBe('artifact');
  expect(perceived.target).toBeNull();
  expect(f.stimuli[0]).not.toHaveProperty('ownerId');
  behaviors.dispose();
  factory.dispose();
});
