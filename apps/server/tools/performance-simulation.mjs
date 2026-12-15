import { performance } from 'node:perf_hooks';
import { writeFile } from 'node:fs/promises';
import { MatchSimulation } from '../dist/multiplayer/MatchSimulation.js';
import { multiplayerTuning, ghostCatalog } from '@da-hanh/content';
const phase = process.argv[2] ?? 'current';
if (!/^[a-z0-9-]+$/.test(phase)) throw new Error('Invalid phase');
const summary = (values) => {
  const sorted = [...values].sort((a, b) => a - b);
  return {
    samples: values.length,
    mean: values.reduce((a, b) => a + b, 0) / values.length,
    p95: sorted[Math.floor((sorted.length - 1) * 0.95)],
    max: sorted.at(-1),
  };
};
const results = [];
for (const members of [1, 4]) {
  const stepMs = [],
    aiMs = [],
    snapshotMs = [];
  for (let round = 0; round < 12; round++) {
    const players = Array.from({ length: members }, (_, i) => ({
      id: `p${i}`,
      name: `Audit${i}`,
      character: 'scout',
      connected: true,
      loaded: true,
      ready: true,
      equipment: multiplayerTuning.defaultEquipment,
    }));
    const match = new MatchSimulation(
      `audit-${round}`,
      players,
      'collection',
      'standard',
      multiplayerTuning,
    );
    for (const player of players) {
      const result = match.command(player.id, {
        missionId: `audit-${round}`,
        sequence: 1000,
        expectedRevision: match.snapshot().revision,
        action: { type: 'loaded' },
      });
      if (!result.ok) throw new Error(`Load failed: ${result.error}`);
    }
    if (match.snapshot().phase !== 'Exploring')
      throw new Error('Benchmark must run active gameplay');
    const system = match.world.ghosts;
    for (const ghost of system.ghosts.values()) system.wake(ghost.id);
    const original = system.step.bind(system);
    system.step = (dt) => {
      const start = performance.now();
      original(dt);
      if (round > 1) aiMs.push(performance.now() - start);
    };
    try {
      for (let tick = 0; tick < 300; tick++) {
        let start = performance.now();
        match.step(1 / multiplayerTuning.fixedStepHz);
        if (round > 1) stepMs.push(performance.now() - start);
        if (tick % 3 === 0) {
          start = performance.now();
          match.snapshot();
          match.world.snapshot();
          if (round > 1) snapshotMs.push(performance.now() - start);
        }
      }
    } finally {
      match.dispose();
    }
  }
  results.push({
    members,
    simulationStepMs: summary(stepMs),
    aiStepMs: summary(aiMs),
    snapshotMs: summary(snapshotMs),
  });
}
await writeFile(
  `docs/performance/${phase}-simulation.json`,
  JSON.stringify(
    {
      phase,
      scenario:
        '12 independent matches, 300 fixed ticks each; first 2 matches warmup; default extraction spawn and awake ghost.',
      fixedStepHz: multiplayerTuning.fixedStepHz,
      snapshotHz: multiplayerTuning.snapshotHz,
      inputHz: multiplayerTuning.inputHz,
      aiTuning: ghostCatalog.tuning,
      results,
    },
    null,
    2,
  ) + '\n',
);
console.log(JSON.stringify(results, null, 2));
