import { expect, test, type Page } from '@playwright/test';

async function launch(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Vào prototype 3D', exact: true }).click();
  await expect(page.locator('canvas')).toBeVisible({ timeout: 30000 });
  await page.getByRole('button', { name: 'Chẩn đoán', exact: true }).click();
  await expect
    .poll(async () => Number(await page.getByTestId('engine-calls').textContent()))
    .toBeGreaterThan(0);
}
async function z(page: Page) {
  const position = await page.getByTestId('engine-position').textContent();
  return Number(position?.split(',')[2]);
}
test('renders a real scene, completes the route, pauses and starts a clean session', async ({
  page,
}, testInfo) => {
  test.setTimeout(60000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await launch(page);
  await expect(page.getByTestId('engine-colliders')).toHaveText('20');
  await page.screenshot({ path: testInfo.outputPath('engine-room.png') });
  await page.locator('canvas').focus();
  await page.keyboard.down('w');
  await expect(page.getByRole('button', { name: 'Nhặt mẫu vật E', exact: true })).toBeEnabled();
  await page.keyboard.up('w');
  await page.keyboard.press('e');
  await expect(
    page.getByText('Đã nhặt mẫu vật · Qua cửa, tìm bảng xanh cuối hành lang.'),
  ).toBeVisible();
  await expect(page.getByTestId('engine-colliders')).toHaveText('19');
  await page.keyboard.down('w');
  await expect(page.getByRole('button', { name: 'Mở / đóng cửa E', exact: true })).toBeEnabled();
  await page.keyboard.up('w');
  await page.keyboard.press('e');
  await expect(page.getByRole('status')).toContainText('[Tiếng cửa trượt]');
  await page.keyboard.press('Escape');
  const pausedZ = await z(page);
  await page.keyboard.down('w');
  await page.waitForTimeout(500);
  expect(await z(page)).toBe(pausedZ);
  await page.keyboard.up('w');
  await page.getByRole('button', { name: 'Tiếp tục kiểm định', exact: true }).last().click();
  await page.locator('canvas').focus();
  await page.keyboard.down('w');
  await expect.poll(() => z(page), { timeout: 15000 }).toBeLessThan(-7.6);
  await page.keyboard.up('w');
  await expect(
    page.getByRole('button', { name: 'Kết thúc kiểm định E', exact: true }),
  ).toBeEnabled();
  await page.keyboard.press('e');
  await expect(
    page.getByRole('heading', { name: 'Đã hoàn tất kiểm định', exact: true }),
  ).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('engine-finish.png') });
  await page.getByRole('button', { name: 'Chạy lại từ đầu' }).click();
  await expect(page.locator('canvas')).toBeVisible({ timeout: 30000 });
  await page.getByRole('button', { name: 'Chẩn đoán', exact: true }).click();
  await expect(page.getByTestId('engine-colliders')).toHaveText('20');
  await expect.poll(() => z(page)).toBe(3.5);
  await page.getByRole('button', { name: 'Trở về trạm', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Vào prototype 3D', exact: true })).toBeVisible();
  expect(errors).toEqual([]);
});

test('reports an asset failure and retries without retaining an old world', async ({ page }) => {
  await page.route('**/assets/station-grid.svg', (route) => route.abort());
  await page.goto('/');
  await page.getByRole('button', { name: 'Vào prototype 3D', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Không thể mở cảnh 3D');
  await page.unroute('**/assets/station-grid.svg');
  await page.getByRole('button', { name: 'Thử lại', exact: true }).click();
  await expect(page.locator('canvas')).toBeVisible({ timeout: 30000 });
  await page.getByRole('button', { name: 'Chẩn đoán', exact: true }).click();
  await expect(page.getByTestId('engine-colliders')).toHaveText('20');
});

test('recovers from WebGL context loss and leaves while assets are loading', async ({ page }) => {
  await launch(page);
  await page
    .locator('canvas')
    .evaluate((canvas) =>
      canvas.dispatchEvent(new Event('webglcontextlost', { cancelable: true })),
    );
  await expect(page.getByRole('alert')).toContainText('Không thể mở cảnh 3D');
  await page.getByRole('button', { name: 'Thử lại', exact: true }).click();
  await expect(page.locator('canvas')).toBeVisible({ timeout: 30000 });
  await page.getByRole('button', { name: 'Trở về trạm', exact: true }).click();
  await page.route('**/assets/station-grid.svg', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 500));
    await route.continue().catch(() => undefined);
  });
  await page.getByRole('button', { name: 'Vào prototype 3D', exact: true }).click();
  await expect(page.getByRole('progressbar')).toBeVisible();
  await page.getByRole('button', { name: 'Hủy', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Vào prototype 3D', exact: true })).toBeVisible();
  await expect(page.locator('canvas')).toHaveCount(0);
});

test.describe('touch sandbox', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
  test('moves with touch, uses a drag to look, and keeps controls in the viewport', async ({
    page,
  }, testInfo) => {
    await launch(page);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    const forward = page.getByRole('button', { name: 'Tiến', exact: true });
    const box = await forward.boundingBox();
    if (!box) throw new Error('Touch movement control missing');
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x: box.x + box.width / 2, y: box.y + box.height / 2 }],
    });
    await expect.poll(() => z(page)).toBeLessThan(3);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await page.getByRole('button', { name: 'Nhặt mẫu vật E', exact: true }).tap();
    await expect(
      page.getByText('Đã nhặt mẫu vật · Qua cửa, tìm bảng xanh cuối hành lang.'),
    ).toBeVisible();
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x: 220, y: 380 }],
    });
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x: 270, y: 400 }],
    });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await page.screenshot({ path: testInfo.outputPath('engine-touch.png') });
    await page.getByRole('button', { name: 'Tạm dừng', exact: true }).tap();
    await expect(page.getByRole('button', { name: 'Chạy lại từ đầu' })).toBeVisible();
  });
});
