import { chromium, expect } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { cpus, platform, release } from 'node:os';
import { setTimeout as delay } from 'node:timers/promises';
import { distribution, TransferLedger } from './performance-support.mjs';
import {
  prepareLite,
  startLite,
  readLite,
  withdrawLite,
  quotaLite,
  abandonLite,
} from './performance-lite-driver.mjs';

function options(args) {
  const startupRuns = Number(args['startup-runs'] ?? 5);
  const mbps = Number(args.mbps ?? 10),
    latencyMs = Number(args['latency-ms'] ?? 80);
  const scenario = args.scenario ?? 'withdraw';
  const kit = args.kit ?? 'carrier';
  const seconds = Number(args.seconds ?? 8);
  if (!Number.isInteger(startupRuns) || startupRuns < 1 || startupRuns > 20)
    throw new Error('startup-runs: 1–20');
  if (
    !Number.isFinite(mbps) ||
    mbps <= 0 ||
    mbps > 10000 ||
    !Number.isFinite(latencyMs) ||
    latencyMs < 0 ||
    latencyMs > 2000
  )
    throw new Error('Invalid network profile');
  if (!['withdraw', 'quota', 'deadline'].includes(scenario) || !['carrier', 'quiet'].includes(kit))
    throw new Error('Invalid Lite scenario/kit');
  if (!Number.isFinite(seconds) || seconds < 2 || seconds > 600) throw new Error('seconds: 2–600');
  const seed = args.seed ?? (scenario === 'quota' ? 'browser-lite-13' : 'sprint-01-a');
  if (!seed.trim() || seed.length > 64) throw new Error('Invalid Lite seed');
  if (scenario === 'quota' && seed !== 'browser-lite-13')
    throw new Error(
      'Quota route is characterized only for browser-lite-13; use withdraw for other seeds',
    );
  return { startupRuns, mbps, latencyMs, scenario, kit, seed, seconds };
}

async function pageFixture(browser, args, quality) {
  const mobile = args.mobile === 'true';
  const context = await browser.newContext({
    viewport: mobile ? { width: 390, height: 844 } : { width: 1280, height: 800 },
    deviceScaleFactor: mobile ? 2 : 1,
    isMobile: mobile,
    hasTouch: mobile,
  });
  const page = await context.newPage();
  page.setDefaultTimeout(30000);
  await page.addInitScript(
    ({ quality, adaptive }) => {
      globalThis.localStorage.setItem(
        'dh.interface.preferences.v1',
        JSON.stringify({ quality, locale: 'vi', adaptiveResolution: adaptive }),
      );
    },
    { quality, adaptive: args.adaptive === 'true' },
  );
  const cdp = await context.newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Performance.enable');
  await cdp.send('HeapProfiler.enable');
  const ledger = new TransferLedger();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  cdp.on('Network.requestWillBeSent', ({ requestId, request }) =>
    ledger.request(requestId, request.url),
  );
  cdp.on('Network.responseReceived', ({ requestId, response }) =>
    ledger.response(requestId, response),
  );
  cdp.on('Network.requestServedFromCache', ({ requestId }) => ledger.cached(requestId));
  cdp.on('Network.dataReceived', ({ requestId, encodedDataLength, dataLength }) =>
    ledger.data(requestId, encodedDataLength, dataLength),
  );
  cdp.on('Network.loadingFinished', ({ requestId, encodedDataLength }) =>
    ledger.finish(requestId, encodedDataLength),
  );
  cdp.on('Network.loadingFailed', ({ requestId, errorText }) => ledger.fail(requestId, errorText));
  return { context, page, cdp, ledger, errors };
}

async function observe(page) {
  return {
    atMs: performance.now(),
    run: await readLite(page),
    metrics: await page.evaluate(() => globalThis.__DA_HANH_PERF__?.snapshot() ?? null),
  };
}

async function recordFrames(page) {
  await page.evaluate(() => {
    const recording = { frames: [], previous: null, id: 0, stopped: false };
    function frame(time) {
      if (recording.stopped) return;
      if (recording.previous !== null && recording.frames.length < 100000)
        recording.frames.push(time - recording.previous);
      recording.previous = time;
      recording.id = globalThis.requestAnimationFrame(frame);
    }
    recording.id = globalThis.requestAnimationFrame(frame);
    globalThis.__DH_LITE_BENCH__ = recording;
  });
}

async function stopFrames(page) {
  return page.evaluate(() => {
    const recording = globalThis.__DH_LITE_BENCH__;
    if (!recording) return [];
    recording.stopped = true;
    globalThis.cancelAnimationFrame(recording.id);
    delete globalThis.__DH_LITE_BENCH__;
    return recording.frames;
  });
}

async function rendererInfo(page) {
  return page.evaluate(() => {
    const gl = globalThis.document.querySelector('canvas')?.getContext('webgl2');
    const extension = gl?.getExtension('WEBGL_debug_renderer_info');
    return extension ? gl.getParameter(extension.UNMASKED_RENDERER_WEBGL) : null;
  });
}

export async function auditLite(browser, args, quality) {
  const config = options(args);
  const result = {
    scene: 'lite',
    quality,
    warmupSeconds: 0,
    measurementMode: config.scenario === 'deadline' ? 'entrance-idle-deadline' : 'input-route',
    config,
    networkProfile: {
      downloadMbps: config.mbps,
      uploadMbps: config.mbps,
      latencyMs: config.latencyMs,
      method: 'CDP emulateNetworkConditions',
    },
    startup: [],
    observations: [],
    errors: [],
    notes: [
      'Startup p75 uses nearest rank; five samples per cache mode are exploratory.',
      'Playable is PLAYING plus visible canvas; pending image fallback is allowed and in-flight requests are listed.',
      'Full-interval rAF samples include automation interaction and final results transition; not a hardware GPU benchmark.',
      'Opt-in in-app metrics are bounded recent windows, not whole-run distributions. Raw rAF covers the measured interval.',
      'Headless/mobile viewport emulation does not certify physical mobile hardware.',
    ],
  };
  let fixture;
  try {
    for (let pair = 0; pair < config.startupRuns; pair++) {
      fixture = await pageFixture(browser, args, quality);
      const { page, cdp, ledger, errors } = fixture;
      await cdp.send('Network.emulateNetworkConditions', {
        offline: false,
        latency: config.latencyMs,
        downloadThroughput: (config.mbps * 1e6) / 8,
        uploadThroughput: (config.mbps * 1e6) / 8,
      });
      await cdp.send('Network.clearBrowserCache');
      for (const cache of ['cold', 'warm']) {
        ledger.requests.clear();
        const preparation = await prepareLite(
          page,
          args.url ?? 'http://127.0.0.1:4173',
          config.seed,
          config.kit,
        );
        const pressed = performance.now();
        await startLite(page);
        const playable = performance.now();
        result.startup.push({
          pair,
          cache,
          preparationVisibleMs: preparation.preparationVisibleMs,
          startPressedMs: pressed - preparation.opened,
          playableMs: playable - preparation.opened,
          startToPlayableMs: playable - pressed,
          transfer: ledger.snapshot(),
        });
        await page.waitForLoadState('networkidle');
        Object.assign(result.startup.at(-1), {
          networkIdleMs: performance.now() - preparation.opened,
          settledTransfer: ledger.snapshot(),
        });
        for (const request of ledger.snapshot().requests)
          if (request.error || request.status >= 400)
            result.errors.push(
              `${cache} request failed: ${request.url}: ${request.error ?? request.status}`,
            );
        console.log(
          `lite ${quality} ${cache} ${pair + 1}/${config.startupRuns}: ${(playable - preparation.opened).toFixed(0)} ms`,
        );
        if (cache === 'cold') {
          await abandonLite(page);
          // Settle pending textures before the paired warm navigation so it actually reuses HTTP cache.
          await page.waitForLoadState('networkidle');
        }
      }
      result.errors.push(...errors);
      if (pair !== config.startupRuns - 1) {
        await fixture.context.close();
        fixture = null;
      }
    }
    for (const cache of ['cold', 'warm']) {
      const samples = result.startup.filter((sample) => sample.cache === cache);
      result[`${cache}Startup`] = {
        playableMs: distribution(samples.map((sample) => sample.playableMs)),
        transferBytes: distribution(samples.map((sample) => sample.transfer.encodedTransferBytes)),
        settledTransferBytes: distribution(
          samples.map((sample) => sample.settledTransfer.encodedTransferBytes),
        ),
      };
    }
    const { page } = fixture;
    result.renderer = await rendererInfo(page);
    await page.evaluate(() => globalThis.__DA_HANH_PERF__?.reset());
    await recordFrames(page);
    let stopped = false;
    const started = performance.now();
    const sampling = (async () => {
      while (!stopped) {
        result.observations.push(await observe(page));
        await delay(1000);
      }
    })().catch((error) => {
      stopped = true;
      result.error = `Observation failed: ${String(error)}`;
    });
    try {
      // A fixed entrance-idle deadline run measures the entire clock separately from active pickup routes.
      if (config.scenario === 'deadline') {
        await page.locator('.lite-results').waitFor({ timeout: 360000 });
        await expect(page.locator('.lite-results')).toHaveAttribute('data-outcome', 'Timeout');
      } else {
        await page.waitForTimeout(config.seconds * 1000);
        if (config.scenario === 'quota') await quotaLite(page);
        else await withdrawLite(page);
      }
    } finally {
      stopped = true;
      result.elapsedSeconds = (performance.now() - started) / 1000;
      result.frameSamplesMs = await stopFrames(page);
      await sampling;
      result.frameDistribution = distribution(result.frameSamplesMs);
      result.fps = result.frameDistribution ? 1000 / result.frameDistribution.mean : null;
      result.terminal = await readLite(page);
      result.observations.push(await observe(page));
    }
    result.errors = [...new Set([...result.errors, ...fixture.errors])];
    result.wholeDeadlineCompleted =
      config.scenario === 'deadline' && result.terminal.outcome === 'Timeout';
    await expect(page.locator('canvas')).toHaveCount(0);
  } catch (error) {
    result.error = String(error);
    if (fixture) result.errors = [...new Set([...result.errors, ...fixture.errors])];
  } finally {
    await fixture?.context.close();
  }
  return result;
}

export async function liteSoak(args) {
  if (args.scenario && args.scenario !== 'withdraw')
    throw new Error('Lite soak supports withdraw only');
  const config = options({ ...args, 'startup-runs': 1 });
  const rounds = Number(args.rounds ?? 10),
    quality = args.quality ?? 'low';
  if (!Number.isInteger(rounds) || rounds < 3 || rounds > 100) throw new Error('rounds: 3–100');
  if (!['low', 'medium', 'high', 'ultra'].includes(quality)) throw new Error('Invalid quality');
  const browser = await chromium.launch({
    headless: args.headed !== 'true',
    ...(args.channel === 'chromium' ? { channel: 'chromium' } : {}),
    args: ['--enable-precise-memory-info'],
  });
  const output = {
    scene: 'lite',
    recordedAt: new Date().toISOString(),
    commit: execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(),
    environment: {
      platform: platform(),
      os: release(),
      cpu: cpus()[0]?.model,
      browser: browser.version(),
      headless: args.headed !== 'true',
      realMobileDevice: false,
    },
    config,
    quality,
    rounds,
    samples: [],
    errors: [],
    note: 'One warmup then measured withdraw/replay cycles with real pickup/extraction. Short runs, not whole missions. Explicit GC is Chromium diagnostic only; GPU counts are not VRAM.',
  };
  let fixture;
  try {
    fixture = await pageFixture(browser, args, quality);
    const { page, cdp } = fixture;
    await prepareLite(page, args.url ?? 'http://127.0.0.1:4173', config.seed, config.kit);
    await startLite(page);
    output.audioEnabled = args.audio === 'true';
    output.renderer = await rendererInfo(page);
    for (let round = 0; round <= rounds; round++) {
      const started = performance.now();
      if (args.audio === 'true') {
        const enable = page.getByRole('button', { name: 'Bật âm thanh', exact: true });
        if (await enable.isVisible()) await enable.click();
        await expect(
          page.getByRole('button', { name: 'Tắt âm thanh', exact: true }),
        ).toHaveAttribute('aria-pressed', 'true');
      }
      await expect(page.getByTestId('lite-value')).toHaveText('0 / 70');
      await expect(page.getByTestId('lite-health')).toHaveText('100');
      await page.waitForTimeout(300);
      const live = await observe(page);
      const liveAudio = await page.getByTestId('audio-diagnostics').textContent();
      await withdrawLite(page);
      const terminal = await readLite(page);
      await expect(page.locator('canvas')).toHaveCount(0);
      await page.waitForTimeout(1200);
      await cdp.send('HeapProfiler.collectGarbage');
      const { metrics } = await cdp.send('Performance.getMetrics');
      const memory = Object.fromEntries(metrics.map(({ name, value }) => [name, value]));
      const after = (await observe(page)).metrics;
      if (
        after?.gauges.liteSessionActive !== 0 ||
        after?.gauges.textures !== 0 ||
        after?.gauges.geometries !== 0
      )
        throw new Error(`Lite resources remain after result: ${JSON.stringify(after?.gauges)}`);
      output.samples.push({
        round,
        warmup: round === 0,
        elapsedWallSeconds: (performance.now() - started) / 1000,
        terminal,
        live: live.metrics,
        liveAudio,
        after,
        jsHeapBytes: memory.JSHeapUsedSize,
        nodes: memory.Nodes,
        documents: memory.Documents,
        listeners: memory.JSEventListeners,
        canvases: await page.locator('canvas').count(),
        audio: await page.getByTestId('audio-diagnostics').textContent(),
      });
      console.log(
        `lite soak ${round}/${rounds}: ${terminal.outcome}, heap ${memory.JSHeapUsedSize}, listeners ${memory.JSEventListeners}`,
      );
      if (round < rounds) {
        await page.getByRole('button', { name: 'Chơi lại cùng mã', exact: true }).click();
        await expect(page.getByTestId('lite-run')).toHaveAttribute('data-session-state', 'PLAYING');
        await page.evaluate(() => globalThis.__DA_HANH_PERF__?.reset());
      }
    }
    output.errors = fixture.errors;
  } catch (error) {
    output.failure = String(error);
    if (fixture) output.errors = fixture.errors;
  } finally {
    await browser.close();
  }
  await mkdir('docs/performance', { recursive: true });
  const destination = `docs/performance/${args.phase ?? 'current'}-soak.json`;
  await writeFile(destination, JSON.stringify(output, null, 2) + '\n');
  console.log(destination);
  if (
    output.failure ||
    output.errors.length ||
    output.samples.length !== rounds + 1 ||
    output.samples.some((sample) => sample.canvases !== 0)
  )
    process.exitCode = 1;
}
