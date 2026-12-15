import { expect, test, type Page } from '@playwright/test';

async function deploy(page: Page, mission = 'research') {
  await page.getByRole('button', { name: 'Prepare', exact: true }).click();
  await page.getByRole('combobox', { name: 'Mission type', exact: true }).selectOption(mission);
  await page.getByRole('button', { name: 'Toggle ready', exact: false }).click();
  await page.getByRole('button', { name: 'Deploy', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Map loaded', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Map loaded', exact: true }).click();
}
async function soloResearch(page: Page) {
  await page.clock.install();
  await page.goto('/#missions');
  await page.getByRole('combobox', { name: 'Ngôn ngữ', exact: true }).selectOption('en');
  await deploy(page);
  const map = page.getByRole('region', { name: 'Operations map', exact: true });
  await map.getByRole('button', { name: /^Platform/ }).click();
  await page.clock.runFor(2100);
  await map.getByRole('button', { name: /^Archive/ }).click();
  await page.clock.runFor(2100);
  await map.getByRole('button', { name: 'Survey / provide support', exact: true }).click();
  await page.clock.runFor(3100);
  const tracker = page.getByRole('region', { name: 'Objective tracker', exact: true });
  await expect(tracker).toContainText('Satisfied, awaiting commit');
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
  await results.getByRole('button', { name: 'Settle / retry', exact: true }).click();
  await expect(results).toContainText('135 Credits · 5 Research');
  return results;
}
test('briefing → tracker → spatial research → extraction → results uses actual simulation and retry is idempotent', async ({
  page,
}) => {
  await soloResearch(page);
  await page.getByRole('combobox', { name: 'Language', exact: true }).selectOption('vi');
  await expect(page.getByRole('region', { name: 'Kết quả nhiệm vụ', exact: true })).toContainText(
    '135 Tín dụng · 5 Nghiên cứu',
  );
  await page.getByRole('button', { name: 'Về căn cứ', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: 'Trạm Điều Tra Số 13', exact: true, level: 1 }),
  ).toBeVisible();
});
test.describe('touch mission operations', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
  test('mission flow fits a narrow viewport and shows settled results', async ({
    page,
  }, testInfo) => {
    const results = await soloResearch(page);
    await results.scrollIntoViewIfNeeded();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await page.screenshot({
      path: testInfo.outputPath('mission-results-touch.png'),
      fullPage: true,
    });
  });
});
test('two browsers join, ready, load and perform a partial server-authoritative extraction', async ({
  page,
  browser,
}) => {
  const second = await browser.newPage();
  try {
    await page.goto('/#missions');
    await page.getByRole('combobox', { name: 'Ngôn ngữ', exact: true }).selectOption('en');
    await page.getByRole('button', { name: 'Create mission room', exact: true }).click();
    const code = page.getByRole('status', { name: 'Room code', exact: true });
    await expect(code).toBeVisible();
    await second.goto('/#missions');
    await second.getByRole('combobox', { name: 'Ngôn ngữ', exact: true }).selectOption('en');
    await second
      .getByRole('textbox', { name: 'Room code', exact: true })
      .fill((await code.textContent())!);
    await second.getByRole('button', { name: 'Join room', exact: true }).click();
    await expect(second.getByRole('status', { name: 'Room code', exact: true })).toBeVisible();
    await expect(
      page.getByRole('region', { name: 'Roster', exact: true }).locator('.mission-member'),
    ).toHaveCount(2);
    await page.getByRole('button', { name: 'Prepare', exact: true }).click();
    await expect(second.getByRole('button', { name: 'Toggle ready', exact: false })).toBeVisible();
    await page.getByRole('button', { name: 'Toggle ready', exact: false }).click();
    await expect(second.getByRole('region', { name: 'Roster', exact: true })).toContainText('✓');
    await second.getByRole('button', { name: 'Toggle ready', exact: false }).click();
    await expect(
      page
        .getByRole('region', { name: 'Roster', exact: true })
        .locator('.mission-member')
        .filter({ hasText: '✓' }),
    ).toHaveCount(2);
    await page.getByRole('button', { name: 'Deploy', exact: true }).click();
    await expect(second.getByRole('button', { name: 'Map loaded', exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Map loaded', exact: true }).click();
    await expect(second.getByRole('button', { name: 'Map loaded', exact: true })).toBeEnabled();
    // Wait for the first load acknowledgement to reach both clients before the next revisioned intent.
    await expect(page.locator('.mission-feedback')).toHaveText('');
    await second.getByRole('button', { name: 'Map loaded', exact: true }).click();
    const map = second.getByRole('region', { name: 'Operations map', exact: true });
    await expect(map).toBeVisible();
    await map.getByRole('button', { name: /^Platform/ }).click();
    await expect(page.getByRole('region', { name: 'Roster', exact: true })).toContainText(
      'Platform',
    );
    await page
      .getByRole('checkbox', {
        name: 'Confirm early withdrawal / leave outsiders behind',
        exact: true,
      })
      .check();
    await page.getByRole('button', { name: 'Hold to launch', exact: true }).click();
    await expect(page.getByRole('region', { name: 'Mission results', exact: true })).toContainText(
      'Withdrawn with incomplete objectives',
      { timeout: 12000 },
    );
    await expect(second.getByRole('region', { name: 'Roster', exact: true })).toContainText(
      'Left behind',
    );
    await expect(
      second.getByRole('region', { name: 'Mission results', exact: true }),
    ).toContainText('0 Credits');
  } finally {
    await second.close();
  }
});
