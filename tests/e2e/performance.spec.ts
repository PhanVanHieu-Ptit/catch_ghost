import { expect, test } from '@playwright/test';

test('changing every graphics preset preserves the live physics world and player position', async ({
  page,
}) => {
  test.setTimeout(90000);
  await page.addInitScript(() =>
    localStorage.setItem('dh.interface.preferences.v1', JSON.stringify({ quality: 'low' })),
  );
  await page.goto('/');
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
  await page.goto('/?perf');
  await page.getByText('Phòng thử nghiệm', { exact: true }).click();
  await page.getByRole('button', { name: 'Vào prototype 3D', exact: true }).click();
  await expect(page.locator('canvas')).toBeVisible();
  await page.getByRole('button', { name: 'Chẩn đoán', exact: true }).click();
  await expect
    .poll(async () => Number(await page.getByTestId('engine-calls').textContent()))
    .toBeGreaterThan(0);
});
