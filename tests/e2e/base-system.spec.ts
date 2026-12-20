import { expect, test, type Page } from '@playwright/test';
async function hub(page: Page) {
  await page.goto('/#base');
  await page.getByRole('combobox', { name: 'Ngôn ngữ', exact: true }).selectOption('en');
  await expect(
    page.getByRole('heading', { name: 'Investigation Station 13', exact: true, level: 1 }),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: /^Interact Operations/ })).toBeEnabled();
}
async function move(page: Page, key: string, axis: 0 | 1, target: number) {
  const position = async () =>
    Number((await page.getByTestId('base-position').textContent())!.split('/')[axis]);
  const increasing = target > (await position());
  await page.locator('canvas').focus();
  await page.keyboard.down(key);
  try {
    await expect
      .poll(
        async () => (increasing ? (await position()) >= target : (await position()) <= target),
        { timeout: 10000, intervals: [20] },
      )
      .toBe(true);
  } finally {
    await page.keyboard.up(key);
  }
}
test('3D operations upgrades, decorates, selects a real mission and restores local state', async ({
  page,
}, info) => {
  await hub(page);
  await page.getByRole('button', { name: /^Interact Operations/ }).click();
  const console = page.getByRole('dialog', { name: 'Operations', exact: true });
  await console
    .getByRole('combobox', { name: 'Select mission', exact: true })
    .selectOption('research');
  const rest = console.locator('article').filter({ hasText: 'Open rest area' });
  await rest.getByRole('button').click();
  await expect(rest.getByRole('button')).toHaveText('Completed');
  await console.getByText('Decorate', { exact: true }).click();
  await console
    .getByRole('combobox', { name: 'Placement socket', exact: true })
    .selectOption('rest.shelf');
  await console.locator('article').filter({ hasText: 'Shift lamp' }).getByRole('button').click();
  await page.getByRole('button', { name: 'Close console', exact: true }).click();
  await page.reload();
  await expect(page.getByRole('button', { name: /^Interact Operations/ })).toBeEnabled();
  await page.getByRole('button', { name: /^Interact Operations/ }).click();
  await expect(page.getByRole('combobox', { name: 'Select mission', exact: true })).toHaveValue(
    'research',
  );
  await expect(
    page
      .getByRole('dialog')
      .locator('article')
      .filter({ hasText: 'Open rest area' })
      .getByRole('button'),
  ).toHaveText('Completed');
  await page.getByRole('button', { name: 'Close console', exact: true }).click();
  await page.getByText('Save and restore', { exact: true }).click();
  await page.getByRole('button', { name: 'Export save', exact: true }).click();
  const exported = JSON.parse(
    await page.getByRole('textbox', { name: 'Save JSON', exact: true }).inputValue(),
  );
  expect(exported.decorations).toEqual([
    { decorationId: 'lamp', socketId: 'rest.shelf', rotation: 0 },
  ]);
  expect(exported.upgrades).toContain('open-rest');
  await page.screenshot({ path: info.outputPath('station-13.png'), fullPage: true });
});
test('walks with the existing motor to research, unlocks a recipe and crafts into saved base storage', async ({
  page,
}) => {
  await hub(page);
  test.setTimeout(45000);
  // Cross the partition through its actual opening, then aim at the research console.
  await move(page, 'KeyD', 0, 1.3);
  await move(page, 'KeyW', 1, -5);
  await move(page, 'KeyD', 0, 4.8);
  const interact = page.getByRole('button', { name: /^Interact Research lab/ });
  await expect(interact).toBeEnabled();
  await interact.click();
  const console = page.getByRole('dialog', { name: 'Research lab', exact: true });
  await console
    .getByRole('combobox', { name: 'Spirit assistant', exact: true })
    .selectOption('ma-chuong');
  const project = console.locator('article').filter({ hasText: 'Hollow bell rhythm' });
  await project.getByRole('button', { name: 'Start research', exact: true }).click();
  await expect(project).toContainText('Completed', { timeout: 18000 });
  await page.getByRole('button', { name: 'Close console', exact: true }).click();
  await move(page, 'KeyA', 0, 1.3);
  await move(page, 'KeyW', 1, -11);
  await move(page, 'KeyD', 0, 4.8);
  await page.getByRole('button', { name: /^Interact Workshop/ }).click();
  const workshop = page.getByRole('dialog', { name: 'Workshop', exact: true });
  await workshop
    .locator('article')
    .filter({ hasText: 'Survey coil — Hollow bell rhythm' })
    .getByRole('button', { name: 'Craft', exact: true })
    .click();
  await expect(workshop).toContainText('Survey coil — Hollow bell rhythm × 1');
  await page.getByRole('button', { name: 'Close console', exact: true }).click();
  await page.reload();
  await page.getByText('Save and restore', { exact: true }).click();
  await page.getByRole('button', { name: 'Export save', exact: true }).click();
  const saved = JSON.parse(
    await page.getByRole('textbox', { name: 'Save JSON', exact: true }).inputValue(),
  );
  expect(saved.equipment['survey-coil-ma-chuong']).toBe(1);
  expect(saved.totalResearch).toBe(5);
});
test('invites a teammate with a real Colyseus room link from operations', async ({
  page,
  browser,
}) => {
  await hub(page);
  await page.getByRole('button', { name: /^Interact Operations/ }).click();
  await page.getByRole('button', { name: 'Invite teammates / create room', exact: true }).click();
  const code = page.getByRole('status', { name: 'Room code', exact: true });
  await expect(code).toBeVisible();
  const invite = page.getByRole('link', { name: 'Invite teammates / create room', exact: true });
  await expect(invite).toHaveAttribute('href', /#missions\?room=/);
  const second = await browser.newPage();
  try {
    await second.goto((await invite.getAttribute('href'))!);
    await second.getByRole('combobox', { name: 'Ngôn ngữ', exact: true }).selectOption('en');
    await expect(second.getByRole('status', { name: 'Room code', exact: true })).toHaveText(
      (await code.textContent())!,
    );
    await expect(
      page.getByRole('region', { name: 'Roster', exact: true }).locator('.mission-member'),
    ).toHaveCount(2);
  } finally {
    await second.close();
  }
  await page.getByRole('button', { name: 'Back to station', exact: true }).click();
  await expect(
    page.getByRole('heading', { level: 1, name: 'Investigation Station 13', exact: true }),
  ).toBeVisible();
});
test('invalid saves remain untouched and explicit JSON recovery works', async ({ page }) => {
  await hub(page);
  await page.getByText('Save and restore', { exact: true }).click();
  await page.getByRole('button', { name: 'Export save', exact: true }).click();
  const valid = await page.getByRole('textbox', { name: 'Save JSON', exact: true }).inputValue();
  await page.evaluate(() => localStorage.setItem('da-hanh.base.v1', '{broken'));
  await page.reload();
  await expect(page.getByText(/Invalid or incompatible save/).first()).toBeVisible();
  await page.getByText('Save and restore', { exact: true }).click();
  await page.getByRole('button', { name: 'Export save', exact: true }).click();
  await expect(page.getByRole('textbox', { name: 'Save JSON', exact: true })).toHaveValue(
    '{broken',
  );
  await page.getByRole('textbox', { name: 'Save JSON', exact: true }).fill(valid);
  await page.getByRole('button', { name: 'Restore JSON', exact: true }).click();
  await expect(page.getByRole('button', { name: /^Interact Operations/ })).toBeEnabled();
});
test.describe('touch hub', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
  test('fits a narrow screen and provides touch interaction', async ({ page }, info) => {
    await hub(page);
    await expect(page.getByTestId('virtual-joystick')).toBeVisible();
    await page.getByRole('button', { name: /^Interact Operations/ }).tap();
    await expect(page.getByRole('dialog', { name: 'Operations', exact: true })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await page.screenshot({ path: info.outputPath('station-touch.png'), fullPage: true });
  });
});
