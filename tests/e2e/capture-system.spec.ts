import { expect, test, type Page } from '@playwright/test';
async function setup(page: Page) {
  await page.goto('/#capture');
  await page.getByRole('button', { name: 'English', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Resonance archive', exact: true })).toBeVisible();
}
async function range(page: Page, name: RegExp, steps: number) {
  const slider = page.getByRole('slider', { name });
  await slider.press('Home');
  for (let i = 0; i < steps; i++) await slider.press('ArrowRight');
}
async function prepare(page: Page) {
  await page.getByRole('button', { name: 'Activate sensor', exact: true }).click();
  await page.getByRole('button', { name: 'Start scan', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Identify traits', exact: true })).toBeVisible({
    timeout: 10000,
  });
  await page.getByRole('button', { name: 'Confirm hypothesis', exact: true }).click();
  await page.getByRole('button', { name: 'Enable stabilizing anchor', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Match frequency', exact: true })).toBeVisible({
    timeout: 10000,
  });
  await range(page, /^Emitter frequency/, 18);
}
async function solveUntilCoop(page: Page) {
  await page.getByRole('button', { name: 'Start resonance', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: 'Waveform synchronization', exact: true }),
  ).toBeVisible({ timeout: 10000 });
  await range(page, /^Phase offset/, 25);
  await expect(page.getByRole('heading', { name: 'Symbol sequence', exact: true })).toBeVisible({
    timeout: 10000,
  });
  // Visible sequence supplies the puzzle; tests do not read hidden runtime state.
  const sequence = await page
    .getByRole('list', { name: 'Symbol sequence', exact: true })
    .getByRole('listitem')
    .allTextContents();
  for (const text of sequence) {
    const name = ['Triangle', 'Square', 'Diamond', 'Circle'].find((value) => text.includes(value))!;
    await page.getByRole('button', { name: new RegExp(name) }).click();
  }
  await expect(page.getByRole('heading', { name: 'Rhythm matching', exact: true })).toBeVisible();
  for (let i = 0; i < 3; i++)
    await page.getByRole('button', { name: 'Tap beat', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: 'Cooperative synchronization', exact: true }),
  ).toBeVisible();
}
test('solo keyboard completes seven steps and five locks without audio and reports pending extraction', async ({
  page,
}, info) => {
  test.setTimeout(45000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await setup(page);
  await page.getByRole('checkbox', { name: 'Reduce motion', exact: true }).check();
  await page.getByRole('button', { name: 'Start solo', exact: true }).click();
  await prepare(page);
  await solveUntilCoop(page);
  await page.getByRole('button', { name: 'Confirm ready', exact: true }).click();
  await page.getByRole('button', { name: 'Seal Memory Box', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Spirit archived', exact: true })).toBeVisible();
  await expect(page.getByText('Reward pending extraction:', { exact: false })).toBeVisible();
  await page.screenshot({ path: info.outputPath('resonance-solo-sealed.png'), fullPage: true });
  expect(errors).toEqual([]);
});
test('two browser clients synchronize independently and a helper disconnect does not block capture', async ({
  page,
  browser,
}, info) => {
  test.setTimeout(60000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await setup(page);
  await page.getByRole('button', { name: 'Create co-op room', exact: true }).click();
  const roomLabel = page.locator('.capture-session-meta > span').first();
  await expect(roomLabel).toContainText('Room code:');
  const roomId = (await roomLabel.textContent())!.replace('Room code:', '').trim();
  const helperContext = await browser.newContext();
  const helper = await helperContext.newPage();
  try {
    await setup(helper);
    await helper.getByRole('textbox', { name: 'Room code', exact: true }).fill(roomId);
    await helper.getByRole('button', { name: 'Join room', exact: true }).click();
    await expect(page.locator('.capture-operators > div')).toHaveCount(2);
    await prepare(page);
    await expect(helper.getByRole('slider', { name: /^Emitter frequency/ })).toBeVisible();
    await range(helper, /^Emitter frequency/, 18);
    await solveUntilCoop(page);
    await helper.getByRole('button', { name: 'Confirm ready', exact: true }).click();
    await expect(helper.getByRole('button', { name: 'Ready', exact: true })).toBeDisabled();
    await page.screenshot({ path: info.outputPath('resonance-coop.png'), fullPage: true });
    await helperContext.close();
    await expect(page.locator('.capture-operators > div')).toHaveCount(1);
    await page.getByRole('button', { name: 'Confirm ready', exact: true }).click();
    await page.getByRole('button', { name: 'Seal Memory Box', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Spirit archived', exact: true })).toBeVisible();
    expect(errors).toEqual([]);
  } finally {
    await helperContext.close();
  }
});
test.describe('touch capture', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
  test('touch setup, pause, cancellation and retry fit the screen', async ({ page }, info) => {
    await setup(page);
    await page.getByRole('button', { name: 'Start solo', exact: true }).tap();
    await page.getByRole('button', { name: 'Activate sensor', exact: true }).tap();
    await page.getByRole('button', { name: 'Pause solo', exact: true }).tap();
    await expect(page.getByText('Simulation and clock are paused', { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Start scan', exact: true })).toBeDisabled();
    await page.getByRole('button', { name: 'Resume', exact: true }).tap();
    await page.getByRole('button', { name: 'Cancel session', exact: true }).tap();
    await expect(page.getByRole('heading', { name: 'Cancelled', exact: true })).toBeVisible();
    await page.getByRole('button', { name: /^Retry/ }).tap();
    await expect(page.getByRole('heading', { name: 'Scan signal', exact: true })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      390,
    );
    await page.screenshot({ path: info.outputPath('resonance-mobile.png'), fullPage: true });
  });
});
