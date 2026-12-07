import { expect, it } from 'vitest';
import { artifactCatalog } from '@da-hanh/content';
import { PrototypeSimulation } from '@da-hanh/game-core';
import { PhysicsWorld, preloadPhysics } from '../physics/PhysicsWorld.js';
import { ArtifactSession, artifactPrototype } from './ArtifactSession.js';
const context = { difficulty: 'standard', players: 1, progress: 0 } as const;
it('consumes real custody changes once, preserves exposure and loses before pending launch at cycle end', async () => {
  await preloadPhysics();
  const definition = artifactPrototype(artifactCatalog.artifacts[0]!.id);
  const physics = new PhysicsWorld(definition),
    sim = new PrototypeSimulation(definition, physics, () => {});
  const session = new ArtifactSession(
    sim,
    physics,
    { artifact: () => {} },
    artifactCatalog.artifacts[0]!.id,
  );
  try {
    const cargo = sim.objects.objects.get('pickup')!;
    cargo.owners.add('player');
    cargo.state = 'carried';
    session.step(1 / 30);
    const first = session.anomaly;
    expect(first).toBeGreaterThan(6);
    cargo.owners.clear();
    session.step(1 / 30);
    cargo.owners.add('player');
    session.step(1 / 30);
    expect(session.anomaly - first).toBeLessThan(1);
    for (let i = 0; i < 23; i++)
      session.anomalyDirector.signal('environment', `fixture/${i}`, context);
    expect(session.anomaly).toBeLessThan(100);
    // The next valid custody pickup reaches 100 before a queued launch may commit.
    session.anomalyDirector.signal('artifactCollected', 'second-fixture', context);
    session.queue('launch', true);
    session.step(1 / 30);
    expect(sim.completed).toBe(true);
    expect(session.anomaly).toBe(100);
    // An externally completed authority signal must also settle its terminal extraction.
    expect(session.extraction.state).toBe('lost');
    expect(session.extraction.committed).toBeNull();
  } finally {
    session.dispose();
    sim.dispose();
    physics.dispose();
  }
});
