import { expect, test, type Page } from '@playwright/test';
async function english(page: Page) {
  await page.getByRole('combobox', { name: 'Ngôn ngữ', exact: true }).selectOption('en');
}
async function next(page: Page) {
  await page.getByRole('button', { name: 'Next lesson', exact: true }).click();
}
async function noOverflow(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
}

test('new investigator completes eight interactive lessons and can replay without changing real progress', async ({
  page,
}) => {
  test.setTimeout(120000);
  page.setDefaultTimeout(15000);
  await page.goto('/#station');
  await english(page);
  await page.getByRole('button', { name: 'Interactive training', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Next lesson', exact: true })).toBeDisabled();
  await expect(page.locator('canvas')).toBeVisible({ timeout: 30000 });
  await expect(page.locator('canvas')).toHaveAttribute('tabindex', '0');
  await page.locator('canvas').focus();
  await page.keyboard.down('w');
  await expect(page.getByText(/✓ Movement completed/)).toBeVisible({ timeout: 10000 });
  await page.keyboard.up('w');
  const box = (await page.locator('canvas').boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 160, box.y + box.height / 2);
  await page.mouse.up();
  await next(page);
  await expect(page.getByRole('heading', { name: /2\/8/ })).toBeVisible();
  await expect(page.locator('canvas')).toBeVisible();
  await expect(page.locator('canvas')).toHaveAttribute('tabindex', '0');
  await page.locator('canvas').focus();
  await page.keyboard.down('ControlLeft');
  await page.keyboard.down('w');
  await expect(page.getByRole('button', { name: 'Interact', exact: true })).toBeEnabled();
  await page.keyboard.up('w');
  await page.keyboard.press('e');
  await page.keyboard.up('ControlLeft');
  await expect(page.getByText(/Silent Bell.*kg/)).toBeVisible();
  await page.keyboard.down('s');
  await expect(page.getByRole('button', { name: 'Next lesson', exact: true })).toBeEnabled({
    timeout: 10000,
  });
  await page.keyboard.up('s');
  await next(page);
  const backpack = page.getByRole('region', { name: 'Backpack', exact: true });
  await backpack.getByRole('button', { name: '2: Anomaly scanner', exact: true }).click();
  const details = page.getByRole('complementary', { name: 'Item details' });
  await details.getByRole('button', { name: 'Equip item', exact: true }).click();
  await details.getByRole('button', { name: 'Use', exact: true }).click();
  await next(page);
  await page.getByRole('button', { name: 'Activate sensor', exact: true }).click();
  await page.getByRole('button', { name: 'Start scan', exact: true }).click();
  await expect(page.getByRole('combobox', { name: 'Spirit', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Confirm hypothesis', exact: true }).click();
  await next(page);
  await page.getByRole('button', { name: 'Enable stabilizing anchor', exact: true }).click();
  const frequency = page.getByRole('slider', { name: /Frequency.*target/i });
  await expect(frequency).toBeVisible();
  const labels = await page.locator('.mission-card label').allTextContents();
  const f = Number(labels.find((s) => /Frequency/i.test(s))!.match(/\d+\.\d+/)![0]);
  const phase = Number(labels.find((s) => /Phase/i.test(s))!.match(/\d+\.\d+/)![0]);
  await frequency.fill(String(f));
  await page.getByRole('slider', { name: /Phase.*target/i }).fill(String(phase));
  await page.getByRole('button', { name: 'Start resonance', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Triangle', exact: true })).toBeVisible({
    timeout: 10000,
  });
  const sequence = await page
    .locator('.mission-card p')
    .filter({ hasText: /[△□◇○].*→/ })
    .textContent();
  for (const symbol of sequence!.match(/[△□◇○]/g)!)
    await page
      .getByRole('button', {
        name: (
          { '△': 'Triangle', '□': 'Square', '◇': 'Diamond', '○': 'Circle' } as Record<
            string,
            string
          >
        )[symbol]!,
        exact: true,
      })
      .click();
  const tap = page.getByRole('button', { name: 'Tap beat', exact: true });
  for (let i = 0; i < 3; i++) {
    await expect(tap).toBeEnabled();
    await tap.click();
  }
  await page.getByRole('button', { name: 'Confirm ready', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Seal Memory Box', exact: true })).toBeVisible({
    timeout: 10000,
  });
  await page.getByRole('button', { name: 'Seal Memory Box', exact: true }).click();
  await next(page);
  await page.getByRole('button', { name: 'Hall', exact: true }).click();
  await page.getByRole('button', { name: 'Archive', exact: true }).click();
  await page.getByRole('button', { name: 'Recover artifact', exact: true }).click();
  await page.getByRole('button', { name: 'Activate spatial anchor', exact: true }).click();
  await next(page);
  await page.getByRole('button', { name: 'Prepare', exact: true }).click();
  await page.getByRole('button', { name: /Toggle ready/ }).click();
  await page.getByRole('button', { name: 'Deploy', exact: true }).click();
  await page.getByRole('button', { name: 'Map loaded', exact: true }).click();
  const map = page.getByRole('region', { name: 'Operations map', exact: true });
  await map.getByRole('button', { name: /^Platform/ }).click();
  await expect(map.getByRole('button', { name: /^Archive/ })).toBeEnabled();
  await map.getByRole('button', { name: /^Archive/ }).click();
  await expect(
    map.getByRole('button', { name: 'Survey / provide support', exact: true }),
  ).toBeEnabled();
  await map.getByRole('button', { name: 'Survey / provide support', exact: true }).click();
  const pickup = page.getByRole('button', { name: 'Pick up', exact: true });
  await expect(pickup).toBeEnabled();
  await pickup.click();
  await expect(map.getByRole('button', { name: /^Platform/ })).toBeEnabled();
  await map.getByRole('button', { name: /^Platform/ }).click();
  await expect(map.getByRole('button', { name: /^Extraction anchor/ })).toBeEnabled();
  await map.getByRole('button', { name: /^Extraction anchor/ }).click();
  await expect(page.getByRole('button', { name: 'Deposit cargo', exact: true })).toBeEnabled();
  await page.getByRole('button', { name: 'Deposit cargo', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Hold to launch', exact: true })).toBeEnabled();
  await page.getByRole('button', { name: 'Hold to launch', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Mission results', exact: true })).toContainText(
    'Success',
    { timeout: 12000 },
  );
  await next(page);
  await page.getByRole('button', { name: 'Open Rest room', exact: true }).click();
  await next(page);
  await expect(page.getByRole('heading', { name: 'Training complete', exact: true })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('da-hanh.base.v1'))).toBeNull();
  await page.getByRole('button', { name: 'Replay from the start', exact: true }).click();
  await expect(page.getByRole('heading', { name: /1\/8/ })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Next lesson', exact: true })).toBeDisabled();
});

test('settings persist key remaps, sensitivity, FOV and relaxed difficulty; conflicts and leaving are recoverable', async ({
  page,
}) => {
  await page.goto('/#station');
  await english(page);
  await page.getByRole('button', { name: 'Settings', exact: true }).first().click();
  await page.getByRole('switch', { name: /Prefer relaxed difficulty/ }).check();
  await page.getByRole('slider', { name: 'Sensitivity', exact: true }).fill('1.6');
  await page.getByRole('slider', { name: 'Field of view', exact: true }).fill('95');
  await page.getByText('Remap keys', { exact: true }).click();
  await page.getByRole('textbox', { name: 'Jump', exact: true }).press('KeyJ');
  await page.getByRole('textbox', { name: 'Interact', exact: true }).press('KeyJ');
  await expect(page.getByRole('textbox', { name: 'Interact', exact: true })).toHaveValue('KeyE');
  await page.reload();
  await page.getByRole('button', { name: 'Play solo mission', exact: true }).click();
  await expect(
    page.getByText('Relaxed Exploration · No deadline · No hazards · No rewards or unlocks', {
      exact: true,
    }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Prepare', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Mission briefing', exact: true })).toContainText(
    'There is no deadline.',
  );
  await expect(page.getByRole('combobox', { name: 'Difficulty', exact: true })).toBeDisabled();
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await expect(page.getByRole('slider', { name: 'Field of view', exact: true })).toHaveValue('95');
  await page.getByRole('dialog').getByRole('button', { name: 'Close', exact: true }).click();
  await page.getByRole('button', { name: 'Back to station', exact: true }).click();
  await expect(
    page.getByRole('dialog', { name: 'Leave the current session?', exact: true }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Keep playing', exact: true }).last().click();
  await expect(page.getByRole('combobox', { name: 'Difficulty', exact: true })).toBeDisabled();
});
for (const viewport of [
  { width: 390, height: 844 },
  { width: 844, height: 390 },
  { width: 768, height: 1024 },
]) {
  test(`touch training and 150% text fit at ${viewport.width}x${viewport.height}`, async ({
    browser,
  }, testInfo) => {
    const context = await browser.newContext({ hasTouch: true, isMobile: true, viewport });
    const page = await context.newPage();
    try {
      await page.addInitScript(() => {
        localStorage.setItem(
          'dh.interface.preferences.v1',
          JSON.stringify({
            locale: 'vi',
            uiScale: 1.5,
            highContrast: true,
            reducedMotion: true,
            audioVolumes: { master: 0 },
          }),
        );
        localStorage.setItem('dh.tutorial.v1', JSON.stringify({ version: 1, lesson: 2 }));
      });
      await page.goto('/#tutorial');
      await expect(page.getByRole('heading', { name: /3\/8/ })).toBeVisible();
      await noOverflow(page);
      await page.getByRole('button', { name: 'Bỏ qua huấn luyện', exact: true }).tap();
      await expect(
        page.getByRole('button', { name: 'Huấn luyện tương tác', exact: true }),
      ).toBeVisible();
      await page.getByRole('button', { name: 'Huấn luyện tương tác', exact: true }).tap();
      await expect(page.getByRole('heading', { name: /3\/8/ })).toBeVisible();
      await page.getByRole('combobox', { name: 'Ngôn ngữ', exact: true }).selectOption('en');
      await noOverflow(page);
      await page.screenshot({ path: testInfo.outputPath('training-touch.png'), fullPage: true });
    } finally {
      await context.close();
    }
  });
}

test('tutorial recovers an asset failure and context loss, and remains skippable', async ({
  page,
}) => {
  await page.route('**/assets/station-grid.svg', (route) => route.abort());
  await page.goto('/#tutorial');
  await expect(page.getByRole('alert')).toContainText('Không thể mở cảnh 3D');
  await page.unroute('**/assets/station-grid.svg');
  await page.getByRole('button', { name: 'Thử lại', exact: true }).click();
  await expect(page.locator('canvas')).toHaveAttribute('tabindex', '0', { timeout: 30000 });
  await page
    .locator('canvas')
    .evaluate((canvas) =>
      canvas.dispatchEvent(new Event('webglcontextlost', { cancelable: true })),
    );
  await expect(page.getByRole('alert')).toContainText('Không thể mở cảnh 3D');
  await page.getByRole('button', { name: 'Bỏ qua huấn luyện', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Chơi nhiệm vụ solo', exact: true })).toBeVisible();
});

test('standard gamepad moves and looks only while the training canvas owns focus', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const pad = {
      connected: true,
      mapping: 'standard',
      axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 16 }, () => ({ pressed: false, touched: false, value: 0 })),
    };
    Object.defineProperty(navigator, 'getGamepads', { value: () => [pad] });
    Object.assign(window, { trainingPad: pad });
    localStorage.setItem(
      'dh.interface.preferences.v1',
      JSON.stringify({ locale: 'en', quality: 'low' }),
    );
  });
  await page.goto('/#tutorial');
  await expect(page.locator('canvas')).toHaveAttribute('tabindex', '0', { timeout: 30000 });
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await page.evaluate(() => {
    const pad = (window as unknown as { trainingPad: { axes: number[] } }).trainingPad;
    pad.axes = [1, 0, 1, 0];
  });
  await page.waitForTimeout(700);
  await expect(page.getByRole('button', { name: 'Next lesson', exact: true })).toBeDisabled();
  await page.getByRole('dialog').getByRole('button', { name: 'Close', exact: true }).click();
  await page.locator('canvas').focus();
  await expect(page.getByRole('button', { name: 'Next lesson', exact: true })).toBeEnabled({
    timeout: 10000,
  });
  await page.evaluate(() => {
    (window as unknown as { trainingPad: { axes: number[] } }).trainingPad.axes = [0, 0, 0, 0];
  });
});
