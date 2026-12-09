import { expect, test, type Page } from '@playwright/test';
async function openHud(page: Page) {
  await page.getByRole('button', { name: 'Chuẩn bị ca trực' }).click();
  await page.getByRole('button', { name: 'Đến phòng chuẩn bị' }).click();
  await page.getByRole('button', { name: 'Đánh dấu sẵn sàng', exact: true }).click();
  await page.getByRole('button', { name: 'Mở bản mẫu HUD', exact: true }).click();
  await expect(page.getByText('SNAPSHOT MẪU', { exact: true })).toBeVisible();
}
test('preparation preserves choices, opens the live mission briefing and retains the HUD preview', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Chuẩn bị ca trực' }).click();
  await page.getByRole('button', { name: /Kỹ thuật viên/ }).click();
  await page.getByRole('button', { name: 'Đến phòng chuẩn bị' }).click();
  await expect(page.getByText('Kỹ thuật viên', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Mở bản mẫu HUD' })).toBeDisabled();
  await page.getByRole('button', { name: 'Đổi hồ sơ' }).click();
  await page.getByRole('button', { name: /Làm quen ca trực/ }).click();
  await page.getByRole('button', { name: 'Dùng hồ sơ này' }).click();
  await expect(
    page.getByRole('heading', { name: 'Hồ sơ triển khai · Huấn luyện — không nhận thưởng' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Chuẩn bị', exact: true }).click();
  await expect(page.getByRole('combobox', { name: 'Loại nhiệm vụ', exact: true })).toHaveValue(
    'training',
  );
  await page.getByRole('button', { name: 'Về trạm', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Làm quen ca trực' })).toBeVisible();
  await page.getByRole('button', { name: 'Đánh dấu sẵn sàng', exact: true }).click();
  await page.getByRole('button', { name: 'Mở bản mẫu HUD', exact: true }).click();
  await expect(page.getByRole('progressbar', { name: 'Thể trạng' })).toHaveAttribute(
    'aria-valuenow',
    '82',
  );
  await page.getByRole('button', { name: 'Tạm dừng', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Nghỉ một nhịp' })).toBeVisible();
  await page.getByRole('button', { name: 'Về bàn trực', exact: true }).click();
  await page.getByRole('button', { name: 'Hủy', exact: true }).last().click();
  await expect(page.getByRole('dialog', { name: 'Nghỉ một nhịp' })).toBeVisible();
  await page.getByRole('button', { name: 'Trở lại HUD' }).click();
  await page.getByRole('button', { name: 'Tạm dừng', exact: true }).click();
  await page.getByRole('button', { name: 'Về bàn trực', exact: true }).click();
  await page.getByRole('button', { name: 'Xác nhận', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('DẠ HÀNH.');
});
test('dialog traps focus, closes with Escape and restores its trigger', async ({ page }) => {
  await page.goto('/');
  const trigger = page.getByRole('button', { name: 'Sổ tay bàn trực', exact: true });
  await trigger.click();
  const dialog = page.getByRole('dialog', { name: 'Sổ tay bàn trực' });
  await expect(dialog).toBeVisible();
  for (let i = 0; i < 6; i++) {
    await page.keyboard.press('Tab');
    await expect(dialog.locator(':focus')).toHaveCount(1);
  }
  await page.keyboard.press('Escape');
  await expect(dialog).not.toBeVisible();
  await expect(trigger).toBeFocused();
});
test('persists accessible preferences and supports tab keyboard selection', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Cài đặt', exact: true }).click();
  await page.getByRole('switch', { name: /Giảm chuyển động/ }).check();
  await page.getByRole('switch', { name: /Tương phản cao/ }).check();
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'reduced');
  await expect(page.locator('html')).toHaveAttribute('data-contrast', 'high');
  await page.getByRole('tab', { name: 'Khả năng truy cập' }).press('ArrowRight');
  await expect(page.getByRole('tab', { name: 'Hiển thị' })).toBeFocused();
  await page.getByRole('slider', { name: 'Cỡ chữ giao diện' }).focus();
  for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowRight');
  await expect(page.locator('html')).toHaveCSS('font-size', '24px');
  await page.getByRole('combobox', { name: 'Ngôn ngữ', exact: true }).first().selectOption('en');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.locator('html')).toHaveAttribute('data-contrast', 'high');
  await expect(page.locator('html')).toHaveCSS('font-size', '24px');
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await page.getByRole('button', { name: 'Restore defaults' }).click();
  await page.getByRole('button', { name: 'Confirm', exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'vi');
  await expect(page.locator('html')).toHaveCSS('font-size', '16px');
});
test('HUD captions and overlays respond to settings without resetting selection', async ({
  page,
}) => {
  await page.goto('/');
  await openHud(page);
  await page.getByRole('button', { name: 'Bộ phát cộng hưởng', exact: true }).click();
  await page.getByRole('button', { name: 'Tạm dừng', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Cài đặt', exact: true }).click();
  await page.getByRole('switch', { name: /Tín hiệu bằng chữ/ }).uncheck();
  await page.getByRole('button', { name: 'Quay lại', exact: true }).click();
  await expect(page.getByText('[Tiếng gõ', { exact: false })).toHaveCount(0);
  await expect(
    page.getByRole('button', { name: 'Bộ phát cộng hưởng', exact: true }),
  ).toHaveAttribute('aria-pressed', 'true');
});
test('inventory has an honest empty state and reports distinguish all three outcomes', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Trang thiết bị', exact: true }).click();
  await page.getByRole('tab', { name: 'Cổ vật', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Chưa có cổ vật trong túi' })).toBeVisible();
  await page.getByRole('button', { name: 'Báo cáo', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Hoàn thành', exact: true })).toBeVisible();
  await page.getByRole('tab', { name: 'Rút lui', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Rút lui', exact: true })).toBeVisible();
  await page.getByRole('tab', { name: 'Thất bại', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Thất bại', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Chưa có quyết toán' })).toBeVisible();
});
test('reduced motion disables indeterminate animation and never invents a percentage', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.getByRole('button', { name: 'Màn hình tải', exact: true }).click();
  const progress = page.getByRole('progressbar');
  await expect(progress).not.toHaveAttribute('aria-valuenow');
  await expect(progress.locator('span')).toHaveCSS('animation-name', 'none');
});
test('standard controller can navigate, confirm and cancel without repeating held input', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const buttons = Array.from({ length: 16 }, () => ({
      pressed: false,
      touched: false,
      value: 0,
    }));
    let polls = 0;
    Object.defineProperty(navigator, 'getGamepads', {
      value: () => {
        polls++;
        return [{ index: 0, mapping: 'standard', axes: [0, 0], buttons }];
      },
    });
    Object.assign(window, {
      getGamepadPolls: () => polls,
      setGamepadButton: (index: number, pressed: boolean) => {
        const button = buttons[index];
        if (button) button.pressed = pressed;
      },
    });
  });
  await page.goto('/');
  const trigger = page.getByRole('button', { name: 'Sổ tay bàn trực', exact: true });
  await trigger.focus();
  const press = async (index: number, pressed: boolean) => {
    const before = await page.evaluate(
      ({ index, pressed }) => {
        const stub = window as unknown as {
          setGamepadButton(index: number, pressed: boolean): void;
          getGamepadPolls(): number;
        };
        stub.setGamepadButton(index, pressed);
        return stub.getGamepadPolls();
      },
      { index, pressed },
    );
    await expect
      .poll(() =>
        page.evaluate(() => (window as unknown as { getGamepadPolls(): number }).getGamepadPolls()),
      )
      .toBeGreaterThan(before);
  };
  await press(0, true);
  await expect(page.getByRole('dialog', { name: 'Sổ tay bàn trực' })).toBeVisible();
  await press(0, false);
  await page.getByRole('dialog').getByRole('button', { name: 'Đóng', exact: true }).last().focus();
  await press(13, true);
  await expect(
    page.getByRole('dialog').getByRole('button', { name: 'Đóng', exact: true }).first(),
  ).toBeFocused();
  await press(1, true);
  await expect(page.getByRole('dialog')).not.toBeVisible();
  await expect(trigger).toBeFocused();
  await press(1, false);
  await press(13, false);
  await page.getByRole('button', { name: 'Cài đặt', exact: true }).focus();
  await press(0, true);
  await press(0, false);
  await page.getByRole('tab', { name: 'Khả năng truy cập' }).focus();
  await press(15, true);
  await press(15, false);
  await expect(page.getByRole('tab', { name: 'Hiển thị' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await page.getByRole('slider', { name: 'Cỡ chữ giao diện' }).focus();
  await press(15, true);
  await press(15, false);
  await expect(page.getByRole('slider', { name: 'Cỡ chữ giao diện' })).toHaveValue('1.1');
  await page.getByRole('tabpanel').getByRole('combobox').focus();
  await press(15, true);
  await press(15, false);
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
});
for (const viewport of [
  { width: 1440, height: 1000 },
  { width: 768, height: 1024 },
  { width: 390, height: 844 },
]) {
  test(`responsive menu and screens at ${viewport.width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize(viewport);
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await page.screenshot({
      path: testInfo.outputPath(`menu-${viewport.width}.png`),
      fullPage: true,
    });
    const assertNoOverflow = async () =>
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
      ).toBe(true);
    await assertNoOverflow();
    await openHud(page);
    await assertNoOverflow();
    await page.screenshot({
      path: testInfo.outputPath(`hud-${viewport.width}.png`),
      fullPage: true,
    });
    await page.getByRole('button', { name: 'Tạm dừng', exact: true }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Cài đặt', exact: true }).click();
    await page.getByRole('tab', { name: 'Hiển thị' }).click();
    await page.getByRole('slider', { name: 'Cỡ chữ giao diện' }).focus();
    for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowRight');
    await assertNoOverflow();
    await page.getByRole('combobox', { name: 'Ngôn ngữ', exact: true }).first().selectOption('en');
    await assertNoOverflow();
    for (const name of ['Personnel', 'Mission files', 'Equipment', 'Report']) {
      await page.getByRole('button', { name, exact: true }).click();
      await assertNoOverflow();
    }
  });
}

test.describe('touch interaction', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
  test('prepares a shift, changes equipment and dismisses overlays using taps', async ({
    page,
  }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Chuẩn bị ca trực' }).tap();
    await page.getByRole('button', { name: /Người vận chuyển/ }).tap();
    await page.getByRole('button', { name: 'Đến phòng chuẩn bị' }).tap();
    await page.getByRole('button', { name: 'Máy quét dấu vết', exact: true }).tap();
    await page
      .getByRole('region', { name: 'Ba lô', exact: true })
      .getByRole('button', { name: '5: Thiết bị phát âm thanh', exact: true })
      .tap();
    await page.getByRole('button', { name: 'Trang bị vật phẩm', exact: true }).tap();
    await page.getByRole('button', { name: 'Quay lại', exact: true }).first().tap();
    await page.getByRole('button', { name: 'Đánh dấu sẵn sàng', exact: true }).tap();
    await page.getByRole('button', { name: 'Mở bản mẫu HUD', exact: true }).tap();
    await expect(
      page.getByRole('button', { name: 'Máy quét dấu vết', exact: true }),
    ).toHaveAttribute('aria-pressed', 'true');
    await page.getByRole('button', { name: 'Tạm dừng', exact: true }).tap();
    await page.getByRole('button', { name: 'Trở lại HUD', exact: true }).tap();
    await expect(page.getByRole('dialog')).not.toBeVisible();
  });
});
test('recovers a failed HUD chunk by reloading, without inventing loading progress', async ({
  page,
}) => {
  await page.route('**/assets/HudScreen-*.js', (route) => route.abort());
  await page.goto('/');
  await page.getByRole('button', { name: 'Màn hình tải', exact: true }).click();
  await page.getByRole('button', { name: 'Mở bản mẫu HUD', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Không tải được giao diện');
  await page.unroute('**/assets/HudScreen-*.js');
  await page.getByRole('button', { name: 'Tải lại trang', exact: true }).click();
  await openHud(page);
});
