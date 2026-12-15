import { expect, test } from '@playwright/test';

test('reviews original art, all quality tiers, animation layers and VFX without renderer errors', async ({
  page,
}, info) => {
  test.setTimeout(90000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error' && /THREE|WebGL|shader|GLTF/i.test(message.text()))
      errors.push(message.text());
  });
  const modelResponse = page.waitForResponse(
    (response) => response.url().endsWith('/shift-lantern.glb') && response.ok(),
  );
  const lowResponse = page.waitForResponse(
    (response) => response.url().endsWith('/shift-lantern-low.bin') && response.ok(),
  );
  await page.goto('/#visuals');
  await expect(page.getByRole('heading', { name: 'Ca trực lệch một nhịp.' })).toBeVisible();
  await expect(page.locator('canvas')).toBeVisible();
  await Promise.all([modelResponse, lowResponse]);
  await page.getByLabel('Ngôn ngữ', { exact: true }).selectOption('en');
  for (const quality of ['low', 'medium', 'high', 'ultra']) {
    await page.getByLabel('Visual quality', { exact: true }).selectOption(quality);
    await page.getByLabel('Animation', { exact: true }).selectOption('Carrying');
    await page.getByLabel('Effect', { exact: true }).selectOption('capture');
    await page.getByLabel('Open door', { exact: true }).check();
    await page.screenshot({ path: info.outputPath(`nightshift-${quality}.png`), fullPage: true });
  }
  await page.getByLabel('Animation', { exact: true }).selectOption('Interacting');
  await page.getByLabel('Effect', { exact: true }).selectOption('anomaly');
  await page.getByLabel('Reduce flashes', { exact: true }).uncheck();
  await page.getByLabel('Reduced motion', { exact: true }).check();
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'reduced');
  await page.getByRole('button', { name: 'Pause motion', exact: true }).click();
  await page.getByRole('button', { name: 'Resume motion', exact: true }).click();
  await page.getByLabel('Adaptive resolution', { exact: true }).check();
  await page.reload();
  await expect(page.getByLabel('Adaptive resolution', { exact: true })).toBeChecked();
  await expect(page.getByLabel('Visual quality', { exact: true })).toHaveValue('ultra');
  await expect(page.getByLabel('Reduced motion', { exact: true })).toBeChecked();
  await expect(page.getByLabel('Reduce flashes', { exact: true })).not.toBeChecked();
  await page.getByRole('button', { name: 'Return to station', exact: true }).click();
  await expect(page.locator('canvas')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('honors system motion reduction on touch viewport and keeps settings reachable after model failure', async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.route('**/shift-lantern.glb', (route) => route.abort());
  await page.goto('/#visuals');
  await expect(page.locator('canvas')).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'reduced');
  await page.getByLabel('Chất lượng hình ảnh', { exact: true }).selectOption('low');
  await page.getByRole('main').getByLabel('Hiệu ứng', { exact: true }).selectOption('anomaly');
  await page.getByLabel('Giảm chuyển động', { exact: true }).check();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: info.outputPath('nightshift-390.png'), fullPage: true });
});
