import { expect, test, type Page } from '@playwright/test';
async function enter(page: Page) {
  await page.goto('/#ghosts');
  await expect(
    page.getByRole('combobox', { name: 'Chọn linh thể', exact: true }).locator('option'),
  ).toHaveCount(6);
  await page.getByRole('button', { name: 'Vào buồng kiểm định', exact: true }).click();
  await expect(page.getByTestId('ghost-state')).toContainText('Dormant');
}
function position(page: Page) {
  return page
    .getByTestId('ghost-health')
    .textContent()
    .then((text) => {
      const values = text!.match(/\((-?[\d.]+), (-?[\d.]+)\)/)!;
      return { x: Number(values[1]), z: Number(values[2]) };
    });
}
test('solo lab scans, identifies and captures a real spirit with warning and capsule custody', async ({
  page,
}, info) => {
  test.setTimeout(60000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.clock.install();
  await enter(page);
  await page.getByRole('button', { name: 'Đánh thức', exact: true }).click();
  await expect(
    page.getByRole('button', { name: 'Bắt đầu cộng hưởng', exact: true }),
  ).toBeDisabled();
  await page.keyboard.down('s');
  await page.clock.runFor(1250);
  await page.keyboard.up('s');
  // HUD snapshots are coarse and React may paint them on the next frame after key release.
  await expect.poll(async () => (await position(page)).z).toBeGreaterThan(3.7);
  await page.keyboard.down('d');
  await page.clock.runFor(3300);
  await page.keyboard.up('d');
  await expect.poll(async () => (await position(page)).x).toBeGreaterThan(10);
  const scan = page.getByRole('button', { name: 'Quét (giữ)', exact: true });
  await scan.focus();
  await page.keyboard.down('Space');
  await page.clock.runFor(6000);
  await expect(page.getByTestId('ghost-evidence')).toContainText('3 / 3', { timeout: 20000 });
  await page.keyboard.up('Space');
  await page
    .getByRole('combobox', { name: 'Giả thuyết nhận diện', exact: true })
    .selectOption('ma-chuong');
  await page.getByRole('spinbutton', { name: 'Tần số', exact: true }).fill('0.18');
  await page.getByRole('button', { name: 'Đặt neo tại chân', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Bắt đầu cộng hưởng', exact: true })).toBeEnabled({
    timeout: 15000,
  });
  await page.getByRole('button', { name: 'Bắt đầu cộng hưởng', exact: true }).click();
  await page.clock.runFor(8500);
  await expect(page.getByTestId('ghost-state')).toContainText('Captured', { timeout: 15000 });
  await expect(page.getByTestId('ghost-coherence')).toHaveText('100.0');
  await expect(
    page.getByRole('status').filter({ hasText: 'Đã niêm phong trong capsule' }),
  ).toBeVisible();
  await page.getByText('Lịch sử sự kiện', { exact: false }).click();
  await expect(page.getByText('windup', { exact: false })).not.toHaveCount(0);
  await page.screenshot({ path: info.outputPath('ghost-captured.png'), fullPage: true });
  expect(errors).toEqual([]);
});
test('pause freezes simulation; 3D blockout renders and archive is bilingual', async ({
  page,
}, info) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await enter(page);
  await page.getByRole('button', { name: 'Tạm dừng', exact: true }).click();
  const clock = await page.getByTestId('ghost-clock').textContent();
  await page.getByRole('button', { name: '3D', exact: true }).click();
  await expect(page.locator('canvas')).toBeVisible();
  await expect(page.getByTestId('ghost-clock')).toHaveText(clock!);
  await page.screenshot({ path: info.outputPath('ghost-3d.png'), fullPage: true });
  await page.getByRole('button', { name: 'Trở về trạm', exact: true }).click();
  await page.getByRole('button', { name: 'Trở về trạm', exact: true }).click();
  await page.getByRole('combobox', { name: 'Ngôn ngữ', exact: true }).selectOption('en');
  await page.getByText('Test facilities', { exact: true }).click();
  await page.getByRole('button', { name: 'Spirit testing', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: 'Ghost Lab · Station 13', exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('combobox', { name: 'Choose spirit', exact: true }).locator('option'),
  ).toHaveCount(6);
  expect(errors).toEqual([]);
});
test.describe('touch Ghost Lab', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
  test('controls fit viewport and pointer cancellation releases movement', async ({
    page,
  }, info) => {
    await enter(page);
    await page.getByRole('button', { name: 'Đi xuống', exact: true }).tap();
    const before = await position(page);
    await page.getByRole('button', { name: 'Tạm dừng', exact: true }).tap();
    expect(await position(page)).toEqual(before);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      390,
    );
    await page.screenshot({ path: info.outputPath('ghost-mobile.png'), fullPage: true });
  });
});
