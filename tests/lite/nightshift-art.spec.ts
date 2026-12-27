import { expect, test } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';

test('loads Mai Khue with working views, six expressions and poses without starting a run', async ({
  page,
}, info) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const model = page.getByTestId('lite-character-model');
  await expect(page.getByRole('heading', { name: 'Mai Khuê', exact: true })).toBeVisible();
  await expect(model).toHaveAttribute('data-model-status', 'ready', { timeout: 30000 });
  await page.screenshot({ path: info.outputPath('mai-khue-front.png'), fullPage: true });
  await page.getByText('Hồ sơ Mai Khuê', { exact: true }).click();
  for (const [name, view] of [
    ['Bên hông', 'side'],
    ['Phía sau', 'back'],
    ['Cận mặt', 'face'],
  ] as const) {
    await page.getByRole('button', { name, exact: true }).click();
    await expect(model).toHaveAttribute('data-view', view);
    await page.screenshot({ path: info.outputPath(`mai-khue-${view}.png`), fullPage: true });
  }
  await page.getByLabel('Tư thế xem trước', { exact: true }).selectOption('Carrying');
  await page.getByLabel('Biểu cảm', { exact: true }).selectOption('scared');
  await expect(model).toHaveAttribute('data-pose', 'Carrying');
  await expect(model).toHaveAttribute('data-expression', 'scared');
  await page.getByRole('radio', { name: /Đế êm/ }).check();
  await expect(model).toHaveAttribute('data-kit', 'quiet');
  await expect(model).toHaveAttribute('data-model-status', 'ready');
  const lowModel = page.waitForResponse(
    (response) => response.url().endsWith('/nightshift/mai-khue-low.glb') && response.ok(),
  );
  await page.getByRole('checkbox', { name: 'Ánh sáng hiện trường', exact: true }).check();
  await lowModel;
  await expect(model).toHaveAttribute('data-model-status', 'ready');
  await page.screenshot({ path: info.outputPath('mai-khue-field-light.png'), fullPage: true });
  await expect(page.getByTestId('lite-run')).toHaveCount(0);
  await page.getByLabel('Ngôn ngữ', { exact: true }).selectOption('en');
  await expect(page.getByLabel('Preview pose', { exact: true })).toHaveValue('Carrying');
  await expect(page.getByRole('button', { name: 'Face', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  expect(errors).toEqual([]);
});

test('a missing investigator GLB keeps a usable fallback and the real solo run', async ({
  page,
}, info) => {
  await page.route('**/assets/models/nightshift/mai-khue*.glb', (route) => route.abort());
  await page.goto('/?perf');
  await expect(page.getByTestId('lite-character-model')).toHaveAttribute(
    'data-model-status',
    'fallback',
    { timeout: 30000 },
  );
  await expect(
    page.getByRole('status').filter({ hasText: 'Đang dùng trang phục dự phòng' }),
  ).toBeVisible();
  const bell = page.waitForResponse(
    (response) => response.url().endsWith('/nightshift/ma-chuong-low.glb') && response.ok(),
  );
  const cabinet = page.waitForResponse(
    (response) => response.url().endsWith('/nightshift/ticket-cabinet-low.glb') && response.ok(),
  );
  await page.getByRole('button', { name: 'Bắt đầu lượt', exact: true }).click();
  await expect(page.getByTestId('lite-run')).toHaveAttribute('data-phase', 'Exploring', {
    timeout: 30000,
  });
  await Promise.all([bell, cabinet]);
  type InstrumentedWindow = Window & {
    __DA_HANH_PERF__?: {
      reset(): void;
      snapshot(): { series: Record<string, { samples: number }>; gauges: Record<string, unknown> };
    };
  };
  await page.evaluate(() => (window as InstrumentedWindow).__DA_HANH_PERF__?.reset());
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          (window as InstrumentedWindow).__DA_HANH_PERF__?.snapshot().series.frameMs?.samples ?? 0,
      ),
    )
    .toBeGreaterThan(30);
  const evidence = await page.evaluate(() => {
    const gl = document.querySelector('canvas')?.getContext('webgl2');
    const debug = gl?.getExtension('WEBGL_debug_renderer_info');
    return {
      scope: 'headless Chromium smoke, not a device performance acceptance',
      userAgent: navigator.userAgent,
      viewport: [innerWidth, innerHeight],
      renderer: debug ? gl?.getParameter(debug.UNMASKED_RENDERER_WEBGL) : null,
      metrics: (window as InstrumentedWindow).__DA_HANH_PERF__?.snapshot(),
    };
  });
  await mkdir(info.outputDir, { recursive: true });
  await writeFile(info.outputPath('field-render.json'), JSON.stringify(evidence, null, 2) + '\n');
  await info.attach('field-render.json', {
    body: JSON.stringify(evidence, null, 2),
    contentType: 'application/json',
  });
  await page.screenshot({ path: info.outputPath('ticket-office-field.png'), fullPage: true });
});

test('character controls fit a narrow viewport and support keyboard selection', async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.getByTestId('lite-character-model')).toHaveAttribute(
    'data-model-status',
    'ready',
    { timeout: 30000 },
  );
  await page.getByText('Hồ sơ Mai Khuê', { exact: true }).click();
  const face = page.getByRole('button', { name: 'Cận mặt', exact: true });
  await face.focus();
  await page.keyboard.press('Enter');
  await expect(face).toHaveAttribute('aria-pressed', 'true');
  await page.screenshot({ path: info.outputPath('mai-khue-mobile.png'), fullPage: true });
  const fits = await page.evaluate(
    () => document.documentElement.scrollWidth <= window.innerWidth + 1,
  );
  expect(fits).toBe(true);
});
