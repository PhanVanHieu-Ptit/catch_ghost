import { expect, test } from '@playwright/test';

test('HUD reflects real commits, telegraphs events, freezes on pause and keeps the extraction route usable', async ({
  page,
}, info) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.clock.install();
  await page.goto('/#anomaly');
  await page.getByRole('combobox', { name: 'Dị biến ban đầu', exact: true }).selectOption('50');
  await page.getByRole('button', { name: 'Bắt đầu chu kỳ', exact: true }).click();
  await expect(page.getByTestId('anomaly-warning')).toContainText('Dị thường');
  await expect(page.getByRole('button', { name: 'Thu hồi cổ vật', exact: true })).toBeDisabled();
  await page.getByRole('button', { name: 'Kích hoạt neo không gian', exact: true }).click();
  await expect(page.getByTestId('anomaly-value')).toHaveText('38.0 / 100');
  await expect(
    page.getByRole('button', { name: 'Kích hoạt neo không gian', exact: true }),
  ).toBeDisabled();
  await page.getByRole('button', { name: 'Sảnh', exact: true }).click();
  await page.getByRole('button', { name: 'Kho lưu trữ', exact: true }).click();
  await page.getByRole('button', { name: 'Thu hồi cổ vật', exact: true }).click();
  await page.getByRole('button', { name: 'Đánh thức linh thể', exact: true }).click();
  await page.clock.runFor(2100);
  await expect(page.locator('.anomaly-event-list')).toContainText('Sắp xảy ra');
  await page.clock.runFor(4500);
  await expect(page.locator('.anomaly-history')).toContainText('Đã kích hoạt');
  await page.getByRole('button', { name: 'Tạm dừng', exact: true }).click();
  const value = await page.getByTestId('anomaly-value').textContent(),
    time = await page.getByTestId('anomaly-clock').textContent();
  await page.clock.runFor(8000);
  await expect(page.getByTestId('anomaly-value')).toHaveText(value!);
  await expect(page.getByTestId('anomaly-clock')).toHaveText(time!);
  await page.getByRole('button', { name: 'Tiếp tục', exact: true }).click();
  await page.getByRole('button', { name: 'Sảnh', exact: true }).click();
  await page.getByRole('button', { name: 'Điểm rút lui', exact: true }).click();
  await expect(page.getByTestId('anomaly-room')).toHaveText('Điểm rút lui');
  await page.screenshot({ path: info.outputPath('anomaly-hud.png'), fullPage: true });
  expect(errors).toEqual([]);
});

test('100 ends the cycle and blocks further actions; a new cycle resets all state', async ({
  page,
}) => {
  await page.clock.install();
  await page.goto('/#anomaly');
  await page.getByRole('combobox', { name: 'Dị biến ban đầu', exact: true }).selectOption('95');
  await page.getByRole('button', { name: 'Bắt đầu chu kỳ', exact: true }).click();
  await expect(page.getByTestId('anomaly-warning')).toContainText('chu kỳ sắp kết thúc');
  await page.getByRole('button', { name: 'Sảnh', exact: true }).click();
  await page.getByRole('button', { name: 'Kho lưu trữ', exact: true }).click();
  await page.getByRole('button', { name: 'Thu hồi cổ vật', exact: true }).click();
  await expect(page.getByTestId('anomaly-value')).toHaveText('100.0 / 100');
  await expect(page.getByTestId('anomaly-warning')).toContainText('Chu kỳ đã khép lại');
  await expect(
    page.getByRole('button', { name: 'Đánh thức linh thể', exact: true }),
  ).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Sảnh', exact: true })).toBeDisabled();
  const time = await page.getByTestId('anomaly-clock').textContent();
  await page.clock.runFor(10000);
  await expect(page.getByTestId('anomaly-clock')).toHaveText(time!);
  await page.getByRole('button', { name: 'Cấu hình chu kỳ mới', exact: true }).click();
  await page.getByRole('combobox', { name: 'Dị biến ban đầu', exact: true }).selectOption('0');
  await page.getByRole('button', { name: 'Bắt đầu chu kỳ', exact: true }).click();
  await expect(page.getByTestId('anomaly-value')).toHaveText('0.0 / 100');
});

test('does not round a chaotic reading up to terminal 100 before the cycle actually ends', async ({
  page,
}) => {
  await page.clock.install();
  await page.goto('/#anomaly');
  await page.getByRole('combobox', { name: 'Dị biến ban đầu', exact: true }).selectOption('95');
  await page.getByRole('button', { name: 'Bắt đầu chu kỳ', exact: true }).click();
  await expect(page.getByTestId('anomaly-value')).toBeVisible();
  await page.clock.runFor(12100);
  await expect(page.getByTestId('anomaly-value')).toHaveText('99.9 / 100');
  await expect(page.getByRole('button', { name: 'Tạm dừng', exact: true })).toBeEnabled();
  await page.clock.runFor(1000);
  await expect(page.getByTestId('anomaly-value')).toHaveText('100.0 / 100');
  await expect(page.getByRole('button', { name: 'Tạm dừng', exact: true })).toBeDisabled();
});

test.describe('English touch HUD', () => {
  test.use({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    reducedMotion: 'reduce',
  });
  test('supports native touch controls, English warnings and a narrow viewport', async ({
    page,
  }, info) => {
    await page.addInitScript(() =>
      localStorage.setItem(
        'dh.interface.preferences.v1',
        JSON.stringify({ locale: 'en', reducedMotion: true }),
      ),
    );
    await page.goto('/#anomaly');
    await page.getByRole('combobox', { name: 'Initial anomaly', exact: true }).selectOption('75');
    await page.getByRole('button', { name: 'Start cycle', exact: true }).tap();
    await expect(page.getByTestId('anomaly-warning')).toContainText('cycle ends at 100');
    await page.getByRole('button', { name: 'Hall', exact: true }).tap();
    await expect(page.getByTestId('anomaly-room')).toHaveText('Hall');
    await expect(
      page.getByRole('progressbar', { name: 'Anomaly level', exact: true }),
    ).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
    await page.screenshot({ path: info.outputPath('anomaly-touch-en.png'), fullPage: true });
  });
});
