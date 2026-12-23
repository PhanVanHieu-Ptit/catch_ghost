import { expect, test } from '@playwright/test';

test('reviews the animated 2D spirit up close, freezes motion and hides captured spirits', async ({
  page,
}, info) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error' && /THREE|WebGL|shader|texture/i.test(message.text()))
      errors.push(message.text());
  });
  const spriteResponse = page.waitForResponse(
    (response) => response.url().endsWith('/archive-keeper-v1.png') && response.ok(),
  );
  await page.goto('/#visuals');
  await page.getByLabel('Góc xem', { exact: true }).selectOption('spirit');
  await spriteResponse;
  const frames = await page.evaluate(async () => {
    const image = new Image();
    image.src = '/assets/spirits/archive-keeper-v1.png';
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    const context = canvas.getContext('2d')!;
    context.drawImage(image, 0, 0);
    const result: { transparent: number; opaque: number }[] = [];
    for (let row = 0; row < 2; row++)
      for (let col = 0; col < 2; col++) {
        const pixels = context.getImageData(col * 627, row * 627, 627, 627).data;
        let transparent = 0,
          opaque = 0;
        for (let i = 3; i < pixels.length; i += 4) {
          if (pixels[i]! < 5) transparent++;
          if (pixels[i]! > 250) opaque++;
        }
        result.push({ transparent: transparent / (627 * 627), opaque: opaque / (627 * 627) });
      }
    return result;
  });
  for (const frame of frames) {
    expect(frame.transparent).toBeGreaterThan(0.4);
    expect(frame.opaque).toBeGreaterThan(0.08);
  }
  await page.getByLabel('Chất lượng hình ảnh', { exact: true }).selectOption('low');
  await expect(page.getByLabel('Động tác', { exact: true })).toBeDisabled();
  await expect(page.getByLabel('Mở cửa', { exact: true })).toBeDisabled();
  await page.getByRole('button', { name: 'Dừng chuyển động', exact: true }).click();
  await page.waitForTimeout(250);
  const canvas = page.locator('canvas');
  const before = await canvas.screenshot({ path: info.outputPath('spirit-portrait-low.png') });
  await page.waitForTimeout(250);
  expect((await canvas.screenshot()).equals(before)).toBe(true);
  await page.getByLabel('Tư thế linh thể', { exact: true }).selectOption('Captured');
  expect((await canvas.screenshot()).equals(before)).toBe(false);
  await page.getByLabel('Chất lượng hình ảnh', { exact: true }).selectOption('high');
  await page.getByLabel('Tư thế linh thể', { exact: true }).selectOption('Chase');
  await page.getByRole('button', { name: 'Tiếp tục chuyển động', exact: true }).click();
  await page.waitForTimeout(500);
  await canvas.screenshot({ path: info.outputPath('spirit-portrait-chase.png') });
  await page.getByLabel('Giảm chuyển động', { exact: true }).check();
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'reduced');
  await page.getByLabel('Góc xem', { exact: true }).selectOption('room');
  await expect(page.getByLabel('Động tác', { exact: true })).toBeEnabled();
  await expect(page.getByLabel('Tư thế linh thể', { exact: true })).toHaveCount(0);
  expect(errors).toEqual([]);
});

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

test('keeps a visible spirit fallback when the 2D atlas fails to load', async ({ page }, info) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.route('**/archive-keeper-v1.png', (route) => route.abort());
  await page.goto('/#visuals');
  await page.getByLabel('Góc xem', { exact: true }).selectOption('spirit');
  await page.getByLabel('Chất lượng hình ảnh', { exact: true }).selectOption('low');
  await page.getByRole('button', { name: 'Dừng chuyển động', exact: true }).click();
  await page.waitForTimeout(350);
  const before = await page
    .locator('canvas')
    .screenshot({ path: info.outputPath('spirit-image-fallback.png') });
  await page.getByLabel('Tư thế linh thể', { exact: true }).selectOption('Captured');
  expect((await page.locator('canvas').screenshot()).equals(before)).toBe(false);
  expect(errors).toEqual([]);
});
