import { expect, test, type Page } from '@playwright/test';

async function english(page: Page, path = '/#characters') {
  await page.goto(path);
  const vi = page.getByRole('combobox', { name: 'Ngôn ngữ', exact: true });
  if (await vi.count()) await vi.first().selectOption('en');
}
async function researchShift(page: Page) {
  await page.goto('/#missions');
  await page.getByRole('button', { name: 'Prepare', exact: true }).click();
  await page.getByRole('combobox', { name: 'Mission type', exact: true }).selectOption('research');
  await page.getByRole('button', { name: /Toggle ready/ }).click();
  await page.getByRole('button', { name: 'Deploy', exact: true }).click();
  await page.getByRole('button', { name: 'Map loaded', exact: true }).click();
  const map = page.getByRole('region', { name: 'Operations map', exact: true });
  await map.getByRole('button', { name: /^Platform/ }).click();
  await page.clock.runFor(2100);
  await map.getByRole('button', { name: /^Archive/ }).click();
  await page.clock.runFor(2100);
  await page.getByRole('button', { name: 'Use ability', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Active ability' })).toContainText(
    'Extraction anchor',
  );
  await map.getByRole('button', { name: 'Survey / provide support', exact: true }).click();
  await page.clock.runFor(3100);
  await map.getByRole('button', { name: /^Platform/ }).click();
  await page.clock.runFor(2100);
  await map.getByRole('button', { name: /^Extraction anchor/ }).click();
  await page.clock.runFor(2100);
  await page.getByRole('button', { name: 'Hold to launch', exact: true }).click();
  await page.clock.runFor(7200);
  const results = page.getByRole('region', { name: 'Mission results', exact: true });
  await expect(results).toContainText('Success');
  await results.getByRole('button', { name: 'Settle / retry', exact: true }).click();
  await expect(results).toContainText('135 Credits · 5 Research');
  await expect(results).toContainText('110 XP');
}
test('earned mission XP → upgrade → respec → reload; online never imports the local profile', async ({
  page,
}, testInfo) => {
  await page.clock.install();
  await english(page);
  await expect(page.getByRole('tab', { name: 'Character Selection', exact: true })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('character-selection.png'), fullPage: true });
  await researchShift(page);
  await page.goto('/#characters');
  await page.getByRole('tab', { name: 'Skill Tree', exact: true }).click();
  const tree = page.getByRole('tabpanel', { name: 'Skill Tree', exact: true });
  await expect(tree).toContainText('Skill points: 1');
  await tree.getByRole('button', { name: 'Upgrade · Field practice', exact: true }).click();
  await expect(tree).toContainText('1/3');
  await expect(tree).toContainText('Current: 2.5% → 5%');
  await expect(page.locator('.character-summary')).toContainText('105');
  await page.screenshot({ path: testInfo.outputPath('skill-tree.png'), fullPage: true });
  const respec = tree.getByRole('button', { name: 'Respec', exact: true });
  await respec.click();
  const dialog = page.getByRole('dialog', { name: 'Respec', exact: true });
  await expect(dialog).toContainText('Credit refund: 30');
  await page.keyboard.press('Escape');
  await expect(respec).toBeFocused();
  await respec.click();
  await dialog.getByRole('button', { name: 'Confirm respec', exact: true }).click();
  await expect(tree).toContainText('Skill points: 1');
  await expect(page.locator('.character-summary')).toContainText('115');
  await page.reload();
  await page.getByRole('tab', { name: 'Progression', exact: true }).click();
  await expect(page.getByRole('tabpanel', { name: 'Progression', exact: true })).toContainText(
    'First shift',
  );
  await expect(page.locator('.character-summary')).toContainText('115');
  await page.goto('/#missions');
  await page.getByRole('button', { name: 'Create mission room', exact: true }).click();
  await expect(page.getByRole('status', { name: 'Room code', exact: true })).toBeVisible();
  await expect(page.locator('.character-summary')).toContainText('01');
  await expect(page.locator('.character-summary')).toContainText('Credits0');
});
test('role selection, cosmetic gates, keyboard tabs and language changes are usable', async ({
  page,
}) => {
  await english(page);
  await page.getByRole('button', { name: 'Select role · Researcher', exact: true }).click();
  await expect(
    page.getByRole('button', { name: 'Select role · Researcher', exact: true }),
  ).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('tab', { name: 'Character Selection', exact: true }).press('ArrowRight');
  await expect(page.getByRole('tab', { name: 'Character Detail', exact: true })).toBeFocused();
  const detail = page.getByRole('tabpanel', { name: 'Character Detail', exact: true });
  await expect(detail).toContainText('Focused study');
  for (const button of await detail.getByRole('button', { name: 'Equip', exact: true }).all()) {
    await expect(button).toBeDisabled();
  }
  await page.getByRole('combobox', { name: 'Language', exact: true }).first().selectOption('vi');
  await expect(
    page.getByRole('tabpanel', { name: 'Chi tiết nhân vật', exact: true }),
  ).toContainText('Tập trung hồ sơ');
  await page.reload();
  await expect(
    page.getByRole('button', { name: 'Chọn vai trò · Nhà nghiên cứu', exact: true }),
  ).toHaveAttribute('aria-pressed', 'true');
});
test('corrupt saves stay intact until an explicit reset confirmation', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('da-hanh.characters.v1', '{corrupt'));
  await english(page);
  await expect(page.getByRole('alert')).toContainText('save is corrupt');
  expect(await page.evaluate(() => localStorage.getItem('da-hanh.characters.v1'))).toBe('{corrupt');
  await page.getByText('Manage solo save', { exact: true }).click();
  await page.getByRole('button', { name: 'Create fresh profile', exact: true }).click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Cancel', exact: true })
    .first()
    .click();
  expect(await page.evaluate(() => localStorage.getItem('da-hanh.characters.v1'))).toBe('{corrupt');
  await page.getByRole('button', { name: 'Create fresh profile', exact: true }).click();
  await page
    .getByRole('dialog')
    .getByRole('button', {
      name: 'Confirm deleting progression and creating a fresh profile',
      exact: true,
    })
    .click();
  await expect(page.getByRole('alert')).toHaveCount(0);
  expect(
    JSON.parse((await page.evaluate(() => localStorage.getItem('da-hanh.characters.v1')))!)
      .schemaVersion,
  ).toBe(1);
});
test.describe('touch personnel files', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
  test('selection, detail, skill tree and progression fit 390 px', async ({ page }, testInfo) => {
    await english(page);
    await page.getByRole('button', { name: 'Select role · Carrier', exact: true }).tap();
    for (const name of ['Character Detail', 'Skill Tree', 'Progression']) {
      const tab = page.getByRole('tab', { name, exact: true });
      await tab.scrollIntoViewIfNeeded();
      await tab.tap();
      await expect(page.getByRole('tabpanel', { name, exact: true })).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
    }
    await page.screenshot({
      path: testInfo.outputPath('character-progression-touch.png'),
      fullPage: true,
    });
  });
});
