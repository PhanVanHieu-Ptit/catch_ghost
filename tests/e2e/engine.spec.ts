import { expect, test, type Page } from '@playwright/test';

async function launch(page: Page) {
  await page.goto('/#station');
  await page.getByText('Phòng thử nghiệm', { exact: true }).click();
  await page.getByRole('button', { name: 'Vào prototype 3D', exact: true }).click();
  await expect(page.locator('canvas')).toBeVisible({ timeout: 30000 });
  await page.locator('.engine-settings > summary').click();
  await page.getByRole('combobox', { name: 'Chất lượng', exact: true }).selectOption('low');
  await page.locator('.engine-settings > summary').click();
  await page.locator('.engine-cargo > summary').click();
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
  await expect(page.getByTestId('engine-colliders')).toHaveText('24');
  await page.screenshot({ path: testInfo.outputPath('engine-room.png') });
  await page.locator('canvas').focus();
  await page.keyboard.down('ControlLeft');
  await page.keyboard.down('w');
  await expect(page.getByRole('button', { name: 'Nhặt mẫu vật E', exact: true })).toBeEnabled();
  await page.keyboard.up('w');
  await expect(page.getByRole('button', { name: 'Nhặt mẫu vật E', exact: true })).toBeEnabled();
  await page.keyboard.press('e');
  await page.keyboard.up('ControlLeft');
  await expect(
    page.getByText('Đã nhặt mẫu vật · Qua cửa, tìm bảng xanh cuối hành lang.'),
  ).toBeVisible();
  await expect(page.getByTestId('engine-colliders')).toHaveText('24');
  await page.keyboard.down('w');
  await expect
    .poll(() => page.getByRole('button', { name: 'Mở / đóng cửa E', exact: true }).isEnabled(), {
      intervals: [50],
    })
    .toBe(true);
  await page.keyboard.up('w');
  await page.keyboard.press('e');
  await expect(page.getByTestId('door-state')).toHaveText('Cửa đang mở');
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
  await expect(page.getByTestId('engine-colliders')).toHaveText('24');
  await expect.poll(() => z(page)).toBe(3.5);
  await page.getByRole('button', { name: 'Trở về trạm', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Vào prototype 3D', exact: true })).toBeVisible();
  expect(errors).toEqual([]);
});

test('reports an asset failure and retries without retaining an old world', async ({ page }) => {
  await page.route('**/assets/station-grid.svg', (route) => route.abort());
  await page.goto('/#station');
  await page.getByText('Phòng thử nghiệm', { exact: true }).click();
  await page.getByRole('button', { name: 'Vào prototype 3D', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Không thể mở cảnh 3D');
  await page.unroute('**/assets/station-grid.svg');
  await page.getByRole('button', { name: 'Thử lại', exact: true }).click();
  await expect(page.locator('canvas')).toBeVisible({ timeout: 30000 });
  await page.getByRole('button', { name: 'Chẩn đoán', exact: true }).click();
  await expect(page.getByTestId('engine-colliders')).toHaveText('24');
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
    const forward = page.getByTestId('virtual-joystick');
    const box = await forward.boundingBox();
    if (!box) throw new Error('Touch movement control missing');
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x: box.x + box.width / 2, y: box.y + 5 }],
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
  test('keeps joystick, look and interaction pointers independent', async ({ page }) => {
    await launch(page);
    const joystick = await page.getByTestId('virtual-joystick').boundingBox();
    if (!joystick) throw new Error('Joystick missing');
    const cdp = await page.context().newCDPSession(page);
    const stick = { id: 1, x: joystick.x + joystick.width / 2, y: joystick.y + 5 };
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [stick] });
    // Stop before stepping onto the stand; coarse polling can miss the interaction window.
    await expect.poll(() => z(page), { intervals: [50] }).toBeLessThan(2.9);
    // Keep the joystick finger captured but neutral while resolving the context button.
    // This avoids walking beyond the target during browser/renderer scheduling delays.
    const neutral = { ...stick, y: joystick.y + joystick.height / 2 };
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [neutral] });
    await expect(page.getByRole('button', { name: 'Nhặt mẫu vật E', exact: true })).toBeEnabled();
    const interact = await page
      .getByRole('button', { name: 'Nhặt mẫu vật E', exact: true })
      .boundingBox();
    if (!interact) throw new Error('Interaction button missing');
    const button = {
      id: 2,
      x: interact.x + interact.width / 2,
      y: interact.y + interact.height / 2,
    };
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [neutral, button],
    });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [button] });
    await expect(
      page.getByText('Đã nhặt mẫu vật · Qua cửa, tìm bảng xanh cuối hành lang.'),
    ).toBeVisible();
    const afterInteract = await z(page);
    const look = { id: 3, x: 220, y: 350 };
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [stick, look] });
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [stick, { ...look, x: 250 }],
    });
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchEnd',
      touchPoints: [{ ...look, x: 250 }],
    });
    await expect.poll(() => z(page)).toBeLessThan(afterInteract - 0.3);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await expect(page.getByTestId('player-state')).toHaveText('Đang mang mẫu');
    // Secondary touches must also trigger object commands without a synthesized click.
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [stick] });
    const drop = await page.getByRole('button', { name: 'Thả đồ G', exact: true }).boundingBox();
    if (!drop) throw new Error('Drop button missing');
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [stick, { id: 4, x: drop.x + drop.width / 2, y: drop.y + drop.height / 2 }],
    });
    await expect(page.getByTestId('cargo-load')).toContainText('0.0 kg');
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  });
});

test('runs, spends stamina, crouches, jumps with remapped input and switches cameras', async ({
  page,
}, testInfo) => {
  await launch(page);
  await expect(page.getByTestId('player-state')).toHaveText('Đứng yên');
  await page.locator('canvas').focus();
  await page.keyboard.down('Shift');
  await page.keyboard.down('w');
  await expect(page.getByTestId('player-state')).toHaveText('Đang chạy');
  await expect
    .poll(async () => Number(await page.getByTestId('player-stamina').getAttribute('value')))
    .toBeLessThan(99);
  await page.keyboard.up('w');
  await page.keyboard.up('Shift');
  // HUD polling can keep sprint held long enough to reach the dynamic sample.
  // Check posture changes on clear floor, where standing/jumping are permitted.
  await page.keyboard.down('s');
  await expect.poll(() => z(page), { intervals: [50] }).toBeGreaterThan(3);
  await page.keyboard.up('s');
  await page.keyboard.down('Control');
  await expect(page.getByTestId('player-state')).toHaveText('Đang cúi');
  await page.keyboard.up('Control');
  await expect(page.getByTestId('player-state')).toHaveText('Đứng yên');
  await page.locator('.engine-settings > summary').click();
  await page.getByText('Đổi phím', { exact: true }).click();
  const jump = page.getByRole('textbox', { name: 'Nhảy', exact: true });
  await jump.focus();
  await page.keyboard.press('j');
  await expect(jump).toHaveValue('KeyJ');
  await page.getByText('Đổi phím', { exact: true }).click();
  await page.getByRole('checkbox', { name: 'Góc nhìn thứ ba', exact: true }).check();
  await page.locator('canvas').focus();
  await page.keyboard.press('j');
  await expect(page.getByTestId('player-state')).toHaveText('Đang nhảy');
  await expect(page.getByTestId('player-state')).toHaveText('Đứng yên');
  await page.screenshot({ path: testInfo.outputPath('engine-third-person.png') });
  await page.getByRole('checkbox', { name: 'Nhấp nhô camera', exact: true }).check();
  await page.getByRole('checkbox', { name: 'Góc nhìn thứ ba', exact: true }).uncheck();
});

test('keeps drag-look and keyboard movement available when pointer lock is rejected', async ({
  page,
}) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.requestPointerLock = () => Promise.reject(new Error('Denied'));
  });
  await launch(page);
  await page.locator('.engine-settings > summary').click();
  await page.getByRole('button', { name: 'Khóa con trỏ', exact: true }).click();
  await expect(page.getByText('Không khóa được con trỏ. Kéo trên cảnh để nhìn.')).toBeVisible();
  await page.locator('.engine-settings > summary').click();
  const canvas = page.locator('canvas');
  const bounds = await canvas.boundingBox();
  if (!bounds) throw new Error('Canvas missing');
  await page.mouse.move(bounds.x + 220, bounds.y + 350);
  await page.mouse.down();
  await page.mouse.move(bounds.x + 240, bounds.y + 355);
  await page.mouse.up();
  await page.keyboard.down('w');
  await expect.poll(() => z(page)).toBeLessThan(3.2);
  await page.keyboard.up('w');
});

test('locks the pointer on a user gesture and clears held movement when released', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const native = HTMLCanvasElement.prototype.requestPointerLock;
    HTMLCanvasElement.prototype.requestPointerLock = async function () {
      try {
        await native.call(this);
      } catch (error) {
        document.body.dataset.lockError = error instanceof Error ? error.name : String(error);
        throw error;
      }
    };
  });
  await launch(page);
  await page.bringToFront();
  await page.locator('.engine-settings > summary').click();
  await page.getByRole('button', { name: 'Khóa con trỏ', exact: true }).click();
  await expect
    .poll(() =>
      page.evaluate(() => document.pointerLockElement?.tagName ?? document.body.dataset.lockError),
    )
    .toBeTruthy();
  const unsupported = await page.evaluate(() => document.body.dataset.lockError);
  test.skip(
    unsupported === 'WrongDocumentError',
    'This Chromium headless runtime rejects native Pointer Lock on a connected canvas.',
  );
  await expect.poll(() => page.evaluate(() => document.pointerLockElement?.tagName)).toBe('CANVAS');
  await page.mouse.move(20, 10);
  await page.keyboard.down('w');
  await expect.poll(() => z(page)).toBeLessThan(3.3);
  await page.evaluate(() => document.exitPointerLock());
  await page.keyboard.up('w');
  await expect(page.getByTestId('player-state')).toHaveText('Đứng yên');
});

test('clears held input on pointer-lock loss events and window blur', async ({ page }) => {
  await launch(page);
  await page.locator('canvas').focus();
  await page.keyboard.down('w');
  await expect.poll(() => z(page)).toBeLessThan(3.3);
  await page.evaluate(() => document.dispatchEvent(new Event('pointerlockchange')));
  await expect(page.getByTestId('player-state')).toHaveText('Đứng yên');
  await page.keyboard.up('w');
  await page.keyboard.down('w');
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await expect(page.getByRole('button', { name: 'Chạy lại từ đầu', exact: true })).toBeVisible();
  await page.keyboard.up('w');
  await page.getByRole('button', { name: 'Tiếp tục kiểm định', exact: true }).last().click();
  await expect(page.getByTestId('player-state')).toHaveText('Đứng yên');
});

test('carries a real object, inspects its record, places it and clears the weight', async ({
  page,
}, testInfo) => {
  await launch(page);
  await page.locator('canvas').focus();
  await page.keyboard.down('ControlLeft');
  await page.keyboard.down('w');
  await expect(page.getByRole('button', { name: 'Nhặt mẫu vật E', exact: true })).toBeEnabled();
  await page.keyboard.up('w');
  await expect(page.getByRole('button', { name: 'Nhặt mẫu vật E', exact: true })).toBeEnabled();
  await page.keyboard.press('e');
  await page.keyboard.up('ControlLeft');
  await expect(page.getByTestId('cargo-load')).toContainText('3.0 kg');
  await expect(page.getByTestId('engine-colliders')).toHaveText('24');
  await page.getByRole('button', { name: 'Xem hồ sơ I', exact: true }).click();
  const record = page.getByRole('region', { name: 'Hồ sơ cổ vật' });
  await expect(record).toContainText('Mẫu Chuông Im');
  await expect(record).toContainText('3 kg');
  await record.getByRole('button', { name: 'Đóng', exact: true }).click();
  await expect(record).toHaveCount(0);
  await page.getByRole('button', { name: 'Xoay phải R', exact: true }).click();
  // Look down and away from the display stand to find a broad clear floor area.
  await page.mouse.move(750, 220);
  await page.mouse.down();
  await page.mouse.move(450, 650, { steps: 20 });
  await page.mouse.up();
  const place = page.getByRole('button', { name: 'Đặt đồ V', exact: true });
  await expect(place).toBeEnabled();
  await page.screenshot({ path: testInfo.outputPath('object-placement.png') });
  await place.click();
  await expect(page.getByTestId('cargo-load')).toContainText('0.0 kg');
  await expect(page.getByRole('button', { name: 'Thả đồ G', exact: true })).toBeDisabled();
  await expect(page.getByTestId('engine-colliders')).toHaveText('24');
});
