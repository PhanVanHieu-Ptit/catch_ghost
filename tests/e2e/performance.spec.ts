import { expect, test } from '@playwright/test';

test('changing every graphics preset preserves the live physics world and player position', async ({
  page,
}) => {
  test.setTimeout(90000);
  await page.addInitScript(() =>
    localStorage.setItem('dh.interface.preferences.v1', JSON.stringify({ quality: 'low' })),
  );
  await page.goto('/#station');
  await page.getByText('Phòng thử nghiệm', { exact: true }).click();
  await page.getByRole('button', { name: 'Vào prototype 3D', exact: true }).click();
  await expect(page.locator('canvas')).toBeVisible();
  await page.getByRole('button', { name: 'Chẩn đoán', exact: true }).click();
  await page.locator('canvas').focus();
  await page.keyboard.down('d');
  await expect
    .poll(async () =>
      Number((await page.getByTestId('engine-position').textContent())?.split(',')[0]),
    )
    .toBeGreaterThan(0.6);
  await page.keyboard.up('d');
  await page.waitForTimeout(350);
  const before = (await page.getByTestId('engine-position').textContent())!.split(',').map(Number);
  await page.locator('.engine-settings > summary').click();
  for (const quality of ['medium', 'high', 'ultra', 'low']) {
    await page.getByRole('combobox', { name: 'Chất lượng', exact: true }).selectOption(quality);
    await expect(page.getByTestId('engine-colliders')).toHaveText('24');
    await page.waitForTimeout(350);
    const after = (await page.getByTestId('engine-position').textContent())!.split(',').map(Number);
    expect(after[0]).toBe(before[0]);
    expect(after[2]).toBe(before[2]);
    // The live Rapier solver may settle vertically by a centimetre; a preset must not reset the world.
    expect(Math.abs(after[1]! - before[1]!)).toBeLessThan(0.03);
  }
  expect(await page.evaluate(() => '__DA_HANH_PERF__' in globalThis)).toBe(false);
});

test('opt-in diagnostics count real render passes and lazy bloom loads only when requested', async ({
  page,
}) => {
  test.setTimeout(90000);
  const requests: string[] = [];
  const errors: string[] = [];
  page.on('request', (request) => requests.push(request.url()));
  page.on('pageerror', (error) => errors.push(error.message));
  await page.addInitScript(() =>
    localStorage.setItem('dh.interface.preferences.v1', JSON.stringify({ quality: 'low' })),
  );
  await page.goto('/?perf#visuals');
  await expect(page.locator('canvas')).toBeVisible();
  await page.waitForFunction(() => {
    const probe = (
      globalThis as unknown as {
        __DA_HANH_PERF__?: { snapshot(): { series: { drawCalls?: { samples: number } } } };
      }
    ).__DA_HANH_PERF__;
    return (probe?.snapshot().series.drawCalls?.samples ?? 0) > 5;
  });
  expect(requests.some((url) => /SelectiveBloom-.*\.js/.test(url))).toBe(false);
  expect(requests.some((url) => /physics-rapier-.*\.js/.test(url))).toBe(false);
  await page.getByLabel('Chất lượng hình ảnh', { exact: true }).selectOption('high');
  await expect.poll(() => requests.some((url) => /SelectiveBloom-.*\.js/.test(url))).toBe(true);
  await page.getByLabel('Tự điều chỉnh độ phân giải', { exact: true }).check();
  expect(errors).toEqual([]);
});

test('prototype diagnostics retain draw counts when the audit resets renderer counters', async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem('dh.interface.preferences.v1', JSON.stringify({ quality: 'low' })),
  );
  await page.goto('/?perf#station');
  await page.getByText('Phòng thử nghiệm', { exact: true }).click();
  await page.getByRole('button', { name: 'Vào prototype 3D', exact: true }).click();
  await expect(page.locator('canvas')).toBeVisible();
  await page.getByRole('button', { name: 'Chẩn đoán', exact: true }).click();
  await expect
    .poll(async () => Number(await page.getByTestId('engine-calls').textContent()))
    .toBeGreaterThan(0);
});

test('low preset remains playable under 4x CPU throttling and live viewport resize', async ({
  page,
}) => {
  test.setTimeout(60000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  try {
    await page.addInitScript(() =>
      localStorage.setItem(
        'dh.interface.preferences.v1',
        JSON.stringify({ quality: 'low', reducedMotion: true }),
      ),
    );
    await page.goto('/#station');
    await page.getByText('Phòng thử nghiệm', { exact: true }).click();
    await page.getByRole('button', { name: 'Vào prototype 3D', exact: true }).click();
    await expect(page.locator('canvas')).toBeVisible();
    await page.getByRole('button', { name: 'Chẩn đoán', exact: true }).click();
    const position = () => page.getByTestId('engine-position').textContent();
    const initial = await position();
    for (const viewport of [
      { width: 390, height: 844 },
      { width: 844, height: 390 },
      { width: 1280, height: 800 },
    ]) {
      await page.setViewportSize(viewport);
      await expect(page.locator('canvas')).toBeVisible();
      await expect(page.getByTestId('engine-colliders')).toHaveText('24');
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
      const before = initial!.split(',').map(Number);
      const after = (await position())!.split(',').map(Number);
      expect(after[0]).toBe(before[0]);
      expect(after[2]).toBe(before[2]);
    }
    await page.locator('canvas').focus();
    await page.keyboard.down('d');
    await expect.poll(async () => Number((await position())?.split(',')[0])).toBeGreaterThan(0.5);
    // A visibility event must clear a held movement even if keyup is never delivered.
    // Synthetic event: native OS tab suspension remains a manual device check.
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await expect(page.getByTestId('player-state')).toHaveText('Đứng yên');
    await page.keyboard.up('d');
    expect(errors).toEqual([]);
  } finally {
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
    await cdp.detach();
  }
});
