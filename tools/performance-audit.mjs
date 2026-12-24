import { chromium } from '@playwright/test';
import { readdir, readFile, mkdir, stat, writeFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import { cpus, platform, release, totalmem } from 'node:os';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { auditLite } from './performance-lite.mjs';

const args = Object.fromEntries(
  process.argv.slice(2).map((arg) => {
    const [key, ...value] = arg.replace(/^--/, '').split('=');
    return [key, value.join('=') || 'true'];
  }),
);
const seconds = Number(args.seconds ?? 8);
if (!Number.isFinite(seconds) || seconds < 2 || seconds > 600) throw new Error('seconds: 2–600');
const base = args.url ?? 'http://127.0.0.1:4173';
const phase = args.phase ?? 'current';
if (!/^[a-z0-9-]+$/.test(phase)) throw new Error('Invalid phase');
const scenes = (
  args.scenes ?? 'main,visuals,prototype,artifacts,ghosts,base,map,multiplayer'
).split(',');
const qualities = (args.qualities ?? 'medium').split(',');
if (
  !scenes.every((scene) =>
    [
      'main',
      'visuals',
      'prototype',
      'artifacts',
      'ghosts',
      'base',
      'map',
      'multiplayer',
      'lite',
    ].includes(scene),
  )
)
  throw new Error('Unknown scene');
if (!qualities.every((quality) => ['low', 'medium', 'high', 'ultra'].includes(quality)))
  throw new Error('Unknown quality');
if (![1, 2, 3, 4].includes(Number(args.members ?? 1))) throw new Error('members: 1–4');
const browser = await chromium.launch({
  headless: args.headed !== 'true',
  ...(args.channel === 'chromium' ? { channel: 'chromium' } : {}),
  args: ['--enable-precise-memory-info'],
});
const browserCdp = await browser.newBrowserCDPSession();
// Keep a native window alive between isolated test contexts on macOS.
const keeper = args.headed === 'true' ? await browser.newPage() : null;
const output = {
  phase,
  recordedAt: new Date().toISOString(),
  commit: execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(),
  workingTree: execFileSync('git', ['status', '--short'], { encoding: 'utf8' }).trim(),
  sourceHashes: Object.fromEntries(
    await Promise.all(
      [
        'tools/performance-audit.mjs',
        'tools/performance-lite.mjs',
        'tools/performance-lite-driver.mjs',
        'tools/performance-support.mjs',
        'apps/client/src/runtime/LiteSession.ts',
        'apps/client/src/performance/source-textures.ts',
        'packages/content/src/lite.default.json',
      ].map(async (path) => [
        path,
        createHash('sha256')
          .update(await readFile(path))
          .digest('hex'),
      ]),
    ),
  ),
  environment: {
    platform: platform(),
    release: release(),
    cpu: cpus()[0]?.model,
    logicalCpus: cpus().length,
    ramBytes: totalmem(),
    node: process.version,
    browser: browser.version(),
    channel: args.channel === 'chromium' ? 'chromium' : 'default',
    headless: args.headed !== 'true',
    viewport: args.mobile === 'true' ? [390, 844] : [1280, 800],
    mobileEmulation: args.mobile === 'true',
    realMobileDevice: false,
  },
  adaptiveResolution: args.adaptive === 'true',
  seconds,
  warmupSeconds: scenes.includes('lite') ? null : 3,
  results: [],
  bundle: [],
};
const dist = resolve(args.dist ?? 'apps/client/dist');
for (const name of await readdir(`${dist}/assets`)) {
  if (!/\.(js|css)$/.test(name)) continue;
  const data = await readFile(`${dist}/assets/${name}`);
  output.bundle.push({ name, bytes: data.length, gzipBytes: gzipSync(data).length });
}
const metrics = (data) => Object.fromEntries(data.metrics.map(({ name, value }) => [name, value]));
async function launchPrototype(page) {
  await page.getByText('Phòng thử nghiệm', { exact: true }).click();
  await page.getByRole('button', { name: 'Vào prototype 3D', exact: true }).click();
}
async function launchLobby(page, members) {
  await page.getByRole('textbox', { name: 'Investigator name' }).fill('AuditHost');
  await page.getByRole('button', { name: 'Create room', exact: true }).click();
  const code = await page.getByTestId('invite-code').textContent({ timeout: 15000 });
  for (let i = 1; i < members; i++) {
    const guest = await page.context().browser().newPage();
    await guest.addInitScript(() =>
      localStorage.setItem(
        'dh.interface.preferences.v1',
        JSON.stringify({ locale: 'en', quality: 'low' }),
      ),
    );
    await guest.goto(`${base}/?perf#lobby`);
    await guest.getByRole('textbox', { name: 'Investigator name' }).fill(`Audit${i}`);
    await guest.getByRole('textbox', { name: 'Invite code', exact: true }).fill(code);
    await guest
      .locator('form')
      .filter({ hasText: 'Invite code' })
      .getByRole('button', { name: 'Join room', exact: true })
      .click();
    page.guests.push(guest);
  }
  await page.getByRole('button', { name: 'Prepare crew' }).click();
  for (const member of [page, ...page.guests])
    await member.getByRole('button', { name: 'Ready', exact: true }).click();
  await page.getByRole('button', { name: 'Start match', exact: true }).click();
  for (const member of [page, ...page.guests])
    await member.getByRole('button', { name: 'Map loaded', exact: true }).click();
}
try {
  for (const scene of scenes)
    for (const quality of qualities) {
      if (scene === 'lite') {
        const result = await auditLite(browser, args, quality);
        output.results.push(result);
        console.log(`lite/${quality}: ${result.error ?? result.terminal?.outcome}`);
        continue;
      }
      const context = await browser.newContext({
        viewport:
          args.mobile === 'true' ? { width: 390, height: 844 } : { width: 1280, height: 800 },
        deviceScaleFactor: args.mobile === 'true' ? 2 : 1,
        isMobile: args.mobile === 'true',
        hasTouch: args.mobile === 'true',
      });
      const page = await context.newPage();
      page.guests = [];
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      const cdp = await context.newCDPSession(page);
      await cdp.send('Performance.enable');
      await cdp.send('Network.enable');
      let rx = 0,
        tx = 0,
        rxMessages = 0,
        txMessages = 0,
        transfer = 0;
      cdp.on('Network.webSocketFrameReceived', ({ response }) => {
        rx += Buffer.byteLength(response.payloadData, response.opcode === 2 ? 'base64' : 'utf8');
        rxMessages++;
      });
      cdp.on('Network.webSocketFrameSent', ({ response }) => {
        tx += Buffer.byteLength(response.payloadData, response.opcode === 2 ? 'base64' : 'utf8');
        txMessages++;
      });
      cdp.on('Network.loadingFinished', (event) => {
        transfer += event.encodedDataLength;
      });
      await page.addInitScript(
        ({ quality, scene, adaptiveResolution }) => {
          localStorage.setItem(
            'dh.interface.preferences.v1',
            JSON.stringify({
              quality,
              adaptiveResolution,
              locale: scene === 'multiplayer' ? 'en' : 'vi',
            }),
          );
        },
        { quality, scene, adaptiveResolution: args.adaptive === 'true' },
      );
      const started = performance.now();
      const hash =
        scene === 'main' || scene === 'prototype'
          ? '#station'
          : scene === 'map'
            ? '#map=audit-seed'
            : scene === 'multiplayer'
              ? '#lobby'
              : `#${scene}`;
      try {
        await page.goto(`${base}/?perf${hash}`);
        await page.bringToFront();
        if (scene === 'prototype') await launchPrototype(page);
        if (scene === 'ghosts') {
          await page.getByRole('button', { name: 'Vào buồng kiểm định', exact: true }).click();
          await page.getByRole('button', { name: 'Đánh thức', exact: true }).click();
          await page.getByRole('button', { name: '3D', exact: true }).click();
        }
        if (scene === 'map')
          await page.getByRole('button', { name: 'Không gian 3D', exact: true }).click();
        if (scene === 'artifacts')
          await page.getByRole('button', { name: 'Vào kiểm định cổ vật', exact: true }).click();
        if (scene === 'multiplayer') await launchLobby(page, Number(args.members ?? 1));
        if (scene === 'main') await page.locator('.station-scene').first().waitFor();
        else
          await page.waitForFunction(
            () => globalThis.__DA_HANH_PERF__?.snapshot().series.frameMs?.samples > 1,
            undefined,
            { timeout: 30000 },
          );
        const firstFrameMs = performance.now() - started;
        const initialTransferBytes = transfer;
        await page.waitForTimeout(3000);
        const warmRender = await page.evaluate(
          () => globalThis.__DA_HANH_PERF__?.snapshot() ?? null,
        );
        await page.evaluate(() => globalThis.__DA_HANH_PERF__?.reset());
        const before = metrics(await cdp.send('Performance.getMetrics'));
        const processBefore = await browserCdp.send('SystemInfo.getProcessInfo').catch(() => null);
        const networkBefore = { rx, tx, rxMessages, txMessages };
        const sampleStart = performance.now();
        await page.waitForTimeout(seconds * 1000);
        const elapsedSeconds = (performance.now() - sampleStart) / 1000;
        const after = metrics(await cdp.send('Performance.getMetrics'));
        const processAfter = await browserCdp.send('SystemInfo.getProcessInfo').catch(() => null);
        const rendererCpuPercentOfOneCore =
          processBefore && processAfter
            ? (100 *
                processAfter.processInfo
                  .filter((p) => p.type === 'renderer')
                  .reduce((sum, p) => {
                    const old = processBefore.processInfo.find((previous) => previous.id === p.id);
                    return sum + (old ? p.cpuTime - old.cpuTime : 0);
                  }, 0)) /
              elapsedSeconds
            : null;
        const render = await page.evaluate(() => {
          const canvas = globalThis.document.querySelector('canvas');
          const gl = canvas?.getContext('webgl2');
          const ext = gl?.getExtension('WEBGL_debug_renderer_info');
          return {
            ...(globalThis.__DA_HANH_PERF__?.snapshot() ?? { fps: null, series: {}, gauges: {} }),
            renderer: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : null,
            navigation: performance.getEntriesByType('navigation')[0]?.toJSON(),
          };
        });
        output.results.push({
          scene,
          quality,
          members: scene === 'multiplayer' ? Number(args.members ?? 1) : null,
          firstFrameMs,
          initialTransferBytes,
          elapsedSeconds,
          warmupSeconds: 3,
          warmRender,
          measurementMode:
            scene === 'map' ? 'demand-idle' : scene === 'main' ? 'ui-idle' : 'continuous',
          ...render,
          rendererCpuPercentOfOneCore,
          cpuTaskPercentOfOneCore:
            (100 * (after.TaskDuration - before.TaskDuration)) / elapsedSeconds,
          jsHeapBytes: after.JSHeapUsedSize,
          audioDiagnostics: await page.getByTestId('audio-diagnostics').textContent(),
          domNodes: after.Nodes,
          eventListeners: after.JSEventListeners,
          network: {
            payloadRxBytesPerSecond: (rx - networkBefore.rx) / elapsedSeconds,
            payloadTxBytesPerSecond: (tx - networkBefore.tx) / elapsedSeconds,
            rxMessagesPerSecond: (rxMessages - networkBefore.rxMessages) / elapsedSeconds,
            txMessagesPerSecond: (txMessages - networkBefore.txMessages) / elapsedSeconds,
          },
          errors,
        });
        console.log(
          `${phase} ${scene}/${quality}: ${render.fps?.toFixed(1)} FPS; calls ${render.series.drawCalls?.mean.toFixed(1)}`,
        );
      } catch (error) {
        output.results.push({ scene, quality, error: String(error), errors });
        console.error(`${scene}/${quality}: ${error}`);
      } finally {
        for (const guest of page.guests) await guest.close();
        await context.close();
      }
    }
} catch (error) {
  output.failure = String(error);
} finally {
  await keeper?.close().catch(() => undefined);
  await browser.close();
}
await mkdir('docs/performance', { recursive: true });
const destination = `docs/performance/${phase}.json`;
await writeFile(destination, JSON.stringify(output, null, 2) + '\n');
console.log(destination, (await stat(destination)).size);
if (output.failure || output.results.some((result) => result.error || result.errors.length))
  process.exitCode = 1;
