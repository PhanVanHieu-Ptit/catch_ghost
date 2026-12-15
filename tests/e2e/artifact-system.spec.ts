import { expect, test, type Page } from '@playwright/test';
async function launch(page: Page) {
  await page.goto('/#artifacts');
  await expect(page.getByRole('heading', { name: 'Kho cổ vật Trạm 13' })).toBeVisible();
  await page.getByRole('button', { name: 'Vào kiểm định cổ vật', exact: true }).click();
  await expect(page.locator('canvas')).toBeVisible({ timeout: 30000 });
  await page.locator('.engine-settings > summary').click();
  await page.getByRole('combobox', { name: 'Chất lượng', exact: true }).selectOption('low');
  await page.locator('.engine-settings > summary').click();
  await page.getByRole('button', { name: 'Chẩn đoán', exact: true }).click();
  await expect
    .poll(async () => Number(await page.getByTestId('engine-calls').textContent()))
    .toBeGreaterThan(0);
}
async function z(page: Page) {
  return Number((await page.getByTestId('engine-position').textContent())?.split(',')[2]);
}
test('discovers, deposits and extracts a real artifact; persists Codex without replay duplicates', async ({
  page,
}, testInfo) => {
  test.setTimeout(60000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await launch(page);
  await expect(page.getByRole('button', { name: 'Nhặt cổ vật', exact: true })).toBeDisabled();
  await page.locator('canvas').focus();
  await page.keyboard.down('w');
  await expect.poll(() => z(page), { intervals: [50] }).toBeLessThan(2.6);
  await page.keyboard.up('w');
  await expect(page.getByRole('button', { name: 'Nhặt cổ vật', exact: true })).toBeEnabled();
  await page.getByRole('button', { name: 'Nhặt cổ vật', exact: true }).click();
  await expect(page.getByTestId('cargo-load')).toContainText('1.2 kg');
  await page.locator('canvas').focus();
  await page.keyboard.down('w');
  await expect.poll(() => z(page), { intervals: [50] }).toBeLessThan(0.1);
  await page.keyboard.up('w');
  await expect(page.getByRole('button', { name: 'Mở / đóng cửa E', exact: true })).toBeEnabled();
  await page.keyboard.press('e');
  await page.keyboard.down('w');
  await expect.poll(() => z(page), { timeout: 15000, intervals: [50] }).toBeLessThan(-7.05);
  await page.keyboard.up('w');
  await page.getByRole('button', { name: 'Nạp cổ vật', exact: true }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Đã nạp · Chưa an toàn' })).toBeVisible();
  await page.getByRole('button', { name: 'Xác nhận rút khi chưa đủ quota', exact: true }).click();
  await expect(page.getByTestId('artifact-manifest')).toContainText('Đã thu hồi: 1');
  await page.getByRole('button', { name: 'Chẩn đoán', exact: true }).click();
  await page.screenshot({ path: testInfo.outputPath('artifact-extraction.png') });
  await page.getByRole('button', { name: 'Trở về trạm', exact: true }).click();
  await expect(page.getByTestId('codex-chuong_lech')).toContainText('Đã thu hồi: 1');
  await page.reload();
  await expect(page.getByTestId('codex-chuong_lech')).toContainText('Đã thu hồi: 1');
  expect(errors).toEqual([]);
});
test('catalog is bilingual and unknown Codex entries reveal no dossier text', async ({ page }) => {
  await page.goto('/#artifacts');
  await expect(
    page.getByRole('combobox', { name: 'Chọn cổ vật kiểm định' }).locator('option'),
  ).toHaveCount(30);
  await expect(page.getByTestId('codex-tem_chua_in')).toContainText('Chưa khám phá');
  await expect(page.getByTestId('codex-tem_chua_in')).not.toContainText('Mặt tem trống');
  await page.getByRole('button', { name: 'Trở về trạm', exact: true }).click();
  await page.getByRole('combobox', { name: 'Ngôn ngữ', exact: true }).selectOption('en');
  await page.getByText('Test facilities', { exact: true }).click();
  await page.getByRole('button', { name: 'Artifact dossiers', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Station 13 artifact archive' })).toBeVisible();
  await expect(
    page.getByRole('combobox', { name: 'Choose test artifact' }).locator('option'),
  ).toHaveCount(30);
});

test.describe('artifact touch layout', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
  test('opens the archive and lab controls within the viewport', async ({ page }, testInfo) => {
    await launch(page);
    await page.getByRole('button', { name: 'Chẩn đoán', exact: true }).tap();
    const panel = page.getByRole('complementary', { name: 'Cargo', exact: true });
    await expect(panel).toBeVisible();
    const bounds = await panel.boundingBox();
    expect(bounds?.x).toBeGreaterThanOrEqual(0);
    expect((bounds?.x ?? 0) + (bounds?.width ?? 0)).toBeLessThanOrEqual(390);
    await expect(page.getByTestId('virtual-joystick')).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath('artifact-mobile.png') });
  });
});
