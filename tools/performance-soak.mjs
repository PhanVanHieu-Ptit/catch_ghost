import { chromium } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import { liteSoak } from './performance-lite.mjs';
const args = Object.fromEntries(
  process.argv.slice(2).map((arg) => arg.replace(/^--/, '').split('=')),
);
const phase = args.phase ?? 'current';
if (!/^[a-z0-9-]+$/.test(phase)) throw new Error('Invalid phase');
const rounds = Number(args.rounds ?? 8);
if (!Number.isInteger(rounds) || rounds < 3 || rounds > 100) throw new Error('rounds: 3–100');
const quality = args.quality ?? 'low';
if (!['low', 'medium', 'high', 'ultra'].includes(quality)) throw new Error('Invalid quality');
if (args.scene && !['lite', 'prototype'].includes(args.scene)) throw new Error('Invalid scene');
if (args.scene === 'lite') {
  await liteSoak(args);
} else {
  const browser = await chromium.launch({
    args: ['--enable-precise-memory-info'],
    ...(args.channel === 'chromium' ? { channel: 'chromium' } : {}),
  });
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.addInitScript(
    (quality) => localStorage.setItem('dh.interface.preferences.v1', JSON.stringify({ quality })),
    quality,
  );
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Performance.enable');
  await cdp.send('HeapProfiler.enable');
  const samples = [];
  let failure = null;
  let failureScreen = null;
  try {
    await page.goto(`${args.url ?? 'http://127.0.0.1:4173'}/?perf#station`);
    await page.getByText('Phòng thử nghiệm', { exact: true }).click();
    for (let round = 0; round <= rounds; round++) {
      await page.getByRole('button', { name: 'Vào prototype 3D', exact: true }).click();
      await page.waitForFunction(
        () => globalThis.__DA_HANH_PERF__?.snapshot().series.physicsStepMs?.samples > 5,
      );
      if (args.audio === 'true') {
        await page.locator('.audio-dock > details > summary').click();
        const enable = page.getByRole('button', { name: 'Bật âm thanh', exact: true });
        if (await enable.isVisible()) await enable.click();
        await page.waitForFunction(() =>
          globalThis.document
            .querySelector('.audio-dock > details > summary')
            ?.textContent?.includes('Âm thanh đã bật'),
        );
        await page.locator('.audio-dock > details > summary').click();
      }
      await page.waitForTimeout(1000);
      const liveAudio = await page.getByTestId('audio-diagnostics').textContent();
      const live = await page.evaluate(() => globalThis.__DA_HANH_PERF__.snapshot().gauges);
      await page.getByRole('button', { name: 'Trở về trạm', exact: true }).click();
      await page.getByRole('button', { name: 'Vào prototype 3D', exact: true }).waitFor();
      // Allow R3F's scheduled disposal to run before measuring a collected heap.
      await page.waitForTimeout(1200);
      await cdp.send('HeapProfiler.collectGarbage');
      const { metrics } = await cdp.send('Performance.getMetrics');
      const m = Object.fromEntries(metrics.map(({ name, value }) => [name, value]));
      samples.push({
        round,
        warmup: round === 0,
        live,
        liveAudio,
        jsHeapBytes: m.JSHeapUsedSize,
        nodes: m.Nodes,
        documents: m.Documents,
        listeners: m.JSEventListeners,
        audio: await page.getByTestId('audio-diagnostics').textContent(),
        canvases: await page.locator('canvas').count(),
      });
      await page.evaluate(() => globalThis.__DA_HANH_PERF__.reset());
      if (args.snapshots === 'true' && [8, rounds].includes(round)) {
        const chunks = [];
        const receive = ({ chunk }) => chunks.push(chunk);
        cdp.on('HeapProfiler.addHeapSnapshotChunk', receive);
        try {
          await cdp.send('HeapProfiler.takeHeapSnapshot', { reportProgress: false });
          await writeFile(`/private/tmp/da-hanh-${phase}-${round}.heapsnapshot`, chunks.join(''));
        } finally {
          cdp.off('HeapProfiler.addHeapSnapshotChunk', receive);
        }
      }
      console.log(`round ${round}: heap ${m.JSHeapUsedSize}; listeners ${m.JSEventListeners}`);
    }
  } catch (error) {
    failure = String(error);
    failureScreen = await page
      .locator('body')
      .innerText()
      .catch(() => null);
    console.error(JSON.stringify({ failure, errors, failureScreen }));
  } finally {
    await browser.close();
  }
  await mkdir('docs/performance', { recursive: true });
  await writeFile(
    `docs/performance/${phase}-soak.json`,
    JSON.stringify(
      {
        phase,
        rounds,
        scene: 'prototype',
        quality,
        channel: args.channel === 'chromium' ? 'chromium' : 'default',
        audioEnabled: args.audio === 'true',
        note: 'Explicit GC after scene exit. Repeated sessions; not full mission completion. Includes warmup separately.',
        samples,
        errors,
        failure,
        failureScreen,
      },
      null,
      2,
    ) + '\n',
  );
  if (failure || errors.length || samples.some((s) => s.canvases !== 0)) process.exitCode = 1;
}
