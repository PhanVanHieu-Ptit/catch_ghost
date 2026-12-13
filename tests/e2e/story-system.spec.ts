import { expect, test, type Page } from '@playwright/test';
async function open(page: Page) {
  await page.goto('/#story');
  await page.getByRole('combobox', { name: 'VI / EN', exact: true }).selectOption('en');
}
async function deploy(page: Page) {
  await page.getByRole('button', { name: 'Prepare', exact: true }).click();
  await page.getByRole('button', { name: /^Toggle ready/ }).click();
  await page.getByRole('button', { name: 'Deploy', exact: true }).click();
  await page.getByRole('button', { name: 'Map loaded', exact: true }).click();
}
test('story briefing, skippable dialogue, cursor resume and successful chapter-stage continuation', async ({
  page,
}) => {
  await page.clock.install();
  await open(page);
  await expect(page.getByText('Prerequisites incomplete', { exact: false }).first()).toBeVisible();
  await page.getByRole('button', { name: 'Continue progression', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Archives · 2/36', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Replay dialogue', exact: true }).click();
  await page.getByRole('button', { name: 'Next line', exact: true }).click();
  await expect(page.getByRole('article', { name: 'Dialogue', exact: true })).toContainText(
    'The meter says',
  );
  await page.reload();
  await expect(page.getByRole('article', { name: 'Dialogue', exact: true })).toContainText(
    'The meter says',
  );
  await page.getByRole('button', { name: 'Skip dialogue', exact: true }).click();
  await expect(page.getByRole('article', { name: 'Dialogue', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Continue progression', exact: true }).click();
  await deploy(page);
  const map = page.getByRole('region', { name: 'Operations map', exact: true });
  await map.getByRole('button', { name: /^Platform/ }).click();
  await page.clock.runFor(2100);
  await map.getByRole('button', { name: /^Control desk/ }).click();
  await page.clock.runFor(2100);
  await map.getByRole('button', { name: 'Survey / provide support', exact: true }).click();
  await page.clock.runFor(3100);
  await map.getByRole('button', { name: /^Platform/ }).click();
  await page.clock.runFor(2100);
  await map.getByRole('button', { name: /^Extraction anchor/ }).click();
  await page.clock.runFor(2100);
  await page.getByRole('button', { name: 'Hold to launch', exact: true }).click();
  await page.clock.runFor(7200);
  await expect(page.getByRole('region', { name: 'Mission results', exact: true })).toContainText(
    'Success',
  );
  await expect
    .poll(() =>
      page.evaluate(
        () => JSON.parse(localStorage.getItem('da-hanh.story.v1') ?? '{}').completedMissions,
      ),
    )
    .toEqual(['chapter-01-mission-1']);
  await page.getByRole('button', { name: 'Return to operations', exact: true }).click();
  await expect(
    page.getByRole('button', { name: 'Bring a memory home', exact: true }).first(),
  ).toHaveAttribute('aria-pressed', 'true');
  await page.reload();
  await expect(
    page.getByRole('button', { name: 'Bring a memory home', exact: true }).first(),
  ).toBeEnabled();
  await expect(page.getByRole('button', { name: /Compare the signal/ }).nth(1)).toBeDisabled();
});
test.describe('touch archives and safe exploration', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
  test('chooses independent relaxed rules and fits the viewport', async ({ page }) => {
    await open(page);
    await page.getByRole('combobox', { name: 'Game modes', exact: true }).selectOption('relaxed');
    await expect(
      page.getByText(
        'No currency, research, XP, materials, collections, base or story progression.',
        { exact: true },
      ),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Start expedition', exact: true }).click();
    await deploy(page);
    await expect(page.locator('.mission-status')).toContainText('∞');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await expect(page.getByRole('region', { name: 'Archives', exact: true })).toContainText(
      'No matching records yet.',
    );
  });
});
test('creates a Custom Room and a joiner receives its rules rather than the locally selected mode', async ({
  page,
  browser,
}) => {
  const second = await browser.newPage();
  try {
    await open(page);
    await page.getByRole('combobox', { name: 'Game modes', exact: true }).selectOption('custom');
    await page
      .getByRole('combobox', { name: 'Custom contract', exact: true })
      .selectOption('research');
    await page.getByRole('spinbutton', { name: 'Deadline (seconds)', exact: true }).fill('120');
    await page.getByRole('checkbox', { name: 'Enable hazards', exact: true }).uncheck();
    await page.getByRole('combobox', { name: 'Play connection', exact: true }).selectOption('host');
    await page.getByRole('button', { name: 'Start expedition', exact: true }).click();
    const output = page.getByRole('status', { name: 'Room code', exact: true });
    await expect(output).toBeVisible();
    await open(second);
    await second
      .getByRole('combobox', { name: 'Game modes', exact: true })
      .selectOption('standard');
    await second
      .getByRole('textbox', { name: 'Room code', exact: true })
      .fill((await output.textContent())!);
    await second.getByRole('button', { name: 'Join room by code', exact: true }).click();
    await expect(second.getByText('Custom Room', { exact: true })).toBeVisible();
    await expect(
      page.getByRole('region', { name: 'Roster', exact: true }).locator('.mission-member'),
    ).toHaveCount(2);
    await page.getByRole('button', { name: 'Prepare', exact: true }).click();
    await expect(second.getByRole('combobox', { name: 'Mission type', exact: true })).toHaveValue(
      'research',
    );
    await expect(second.getByRole('combobox', { name: 'Difficulty', exact: true })).toBeDisabled();
  } finally {
    await second.close();
  }
});
