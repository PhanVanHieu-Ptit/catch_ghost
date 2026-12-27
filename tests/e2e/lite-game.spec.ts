import { expect, test, type Page } from '@playwright/test';
async function start(page: Page) {
  await page.goto('/#lite3d');
  await expect(page.getByRole('heading', { name: 'Chuẩn bị ca trực' })).toBeVisible();
  await page.getByRole('textbox', { name: 'Mã ca trực' }).fill('browser-lite-13');
  await page.getByRole('button', { name: 'Bắt đầu lượt', exact: true }).click();
  await expect(page.locator('canvas')).toBeVisible({ timeout: 30000 });
  await expect(page.getByTestId('lite-run')).toHaveAttribute('data-phase', 'Exploring');
  await expect(page.getByTestId('lite-run')).toHaveAttribute('data-session-state', 'PLAYING');
  await expect(page.getByTestId('lite-guidance')).toContainText('Bước đầu');
}
async function axis(page: Page, index: number) {
  return Number(
    (await page.getByTestId('lite-run').getAttribute('data-position'))!.split(',')[index],
  );
}
async function walk(page: Page, key: string, check: () => Promise<boolean>) {
  await page.locator('canvas').focus();
  await page.keyboard.down(key);
  try {
    await expect.poll(check, { timeout: 10000, intervals: [40] }).toBe(true);
  } finally {
    await page.keyboard.up(key);
  }
}
async function face(page: Page, x: number, z: number, y?: number) {
  const px = await axis(page, 0),
    pz = await axis(page, 2),
    py = await axis(page, 1);
  const yaw = Math.atan2(px - x, pz - z),
    pitch = y === undefined ? 0 : Math.atan2(y - py - 0.6, Math.hypot(px - x, pz - z));
  const currentYaw = Number(await page.getByTestId('lite-run').getAttribute('data-yaw')),
    currentPitch = Number(await page.getByTestId('lite-run').getAttribute('data-pitch'));
  const dx = -Math.atan2(Math.sin(yaw - currentYaw), Math.cos(yaw - currentYaw)) / 0.002,
    dy = -(pitch - currentPitch) / 0.002;
  const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 180)),
    box = (await page.locator('canvas').boundingBox())!;
  for (let i = 0; i < steps; i++) {
    await page.mouse.move(box.x + box.width / 2, box.y + box.height * 0.45);
    await page.mouse.down();
    await page.mouse.move(
      box.x + box.width / 2 + dx / steps,
      box.y + box.height * 0.45 + dy / steps,
      { steps: 3 },
    );
    await page.mouse.up();
  }
  await expect
    .poll(async () =>
      Math.abs(Number(await page.getByTestId('lite-run').getAttribute('data-pitch')) - pitch),
    )
    .toBeLessThan(0.02);
  await expect
    .poll(async () => {
      const value = Number(await page.getByTestId('lite-run').getAttribute('data-yaw'));
      return Math.abs(Math.atan2(Math.sin(value - yaw), Math.cos(value - yaw)));
    })
    .toBeLessThan(0.02);
}
async function go(page: Page, x: number, z: number) {
  const position = async () => {
    const value = (await page.getByTestId('lite-run').getAttribute('data-position'))!.split(',');
    return { x: Number(value[0]), z: Number(value[2]) };
  };
  // Coarse polling can miss the whole arrival radius. Read one atomic pose, then
  // use short crouched key presses for the final approach instead of holding W past it.
  await face(page, x, z);
  const start = await position();
  const distance = Math.hypot(x - start.x, z - start.z);
  if (distance < 0.3) return;
  const dx = (x - start.x) / distance,
    dz = (z - start.z) / distance;
  if (distance > 1) {
    await walk(page, 'w', async () => {
      const current = await position();
      return (current.x - start.x) * dx + (current.z - start.z) * dz >= distance - 1;
    });
  }
  await page.locator('canvas').focus();
  await page.keyboard.down('Control');
  try {
    for (let attempt = 0; attempt < 24; attempt++) {
      const current = await position(),
        tx = x - current.x,
        tz = z - current.z;
      if (Math.hypot(tx, tz) < 0.3) return;
      const forward = tx * dx + tz * dz,
        right = -tx * dz + tz * dx;
      const key =
        Math.abs(forward) >= Math.abs(right) ? (forward > 0 ? 'w' : 's') : right > 0 ? 'd' : 'a';
      await page.keyboard.press(key, { delay: 80 });
      // The public HUD pose publishes at 10 Hz; allow the released input to reach it.
      await page.waitForTimeout(120);
    }
  } finally {
    await page.keyboard.up('Control');
  }
  const arrived = await position();
  expect(Math.hypot(arrived.x - x, arrived.z - z)).toBeLessThan(0.3);
}
test('opens directly into the expedition and can visit the station and return through browser history', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'DẠ HÀNH', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Nhận ca', exact: true })).toBeEnabled();
  await page.getByRole('button', { name: 'Về bàn trực', exact: true }).click();
  await expect(page).toHaveURL(/#station$/);
  await expect(page.getByRole('button', { name: 'Vào ca trực', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Vào ca trực', exact: true }).click();
  await expect(page).toHaveURL(/#lite$/);
  await expect(page.getByRole('button', { name: 'Nhận ca', exact: true })).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/#station$/);
  await expect(page.getByRole('button', { name: 'Vào ca trực', exact: true })).toBeVisible();
});
test('explores through a real doorway, recovers a quota in the north archive and extracts Success', async ({
  page,
}, testInfo) => {
  test.setTimeout(120000);
  await start(page);
  await expect(page.getByRole('region', { name: 'Mục tiêu ca trực' })).toContainText(
    'Khám phá kho · tìm cổ vật phát sáng',
  );
  await go(page, 5, 3);
  await go(page, 5, -1.6);
  await go(page, 7, -1.6);
  await face(page, 7, -3, 0.55);
  await expect(page.getByRole('button', { name: 'Thu thập', exact: true })).toBeEnabled();
  await expect(page.getByTestId('lite-guidance')).toContainText('Bấm E');
  await page.keyboard.press('e');
  await expect(page.getByTestId('lite-value')).toHaveText('45 / 70');
  await go(page, -7, -1.6);
  await face(page, -7, -3, 0.55);
  await expect(page.getByRole('button', { name: 'Thu thập', exact: true })).toBeEnabled();
  await page.keyboard.press('e');
  await expect(page.getByTestId('lite-value')).toHaveText('80 / 70');
  await expect(page.getByTestId('lite-guidance')).toContainText('Đủ điểm rồi');
  await expect(page.getByRole('region', { name: 'Mục tiêu ca trực' })).toContainText(
    'Đã đủ mục tiêu · quay về cửa vào',
  );
  await expect(
    page.getByRole('progressbar', { name: 'Cổ vật / mục tiêu', exact: true }),
  ).toHaveAttribute('value', '70');
  await page.screenshot({ path: testInfo.outputPath('lite-north-recovery.png') });
  await go(page, 5, -1.6);
  await go(page, 5, 3);
  await go(page, 0, 5.2);
  await page.keyboard.press('e');
  await expect(page.getByRole('heading', { name: 'Hoàn thành thu hồi', exact: true })).toBeVisible({
    timeout: 15000,
  });
  await expect(page.getByTestId('lite-result-value')).toHaveText('80 / 70');
});

test('prepares a quiet expedition in English and carries the selected kit into the live HUD', async ({
  page,
}, testInfo) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/#lite3d');
  await expect(page.getByRole('heading', { name: 'DẠ HÀNH', exact: true })).toBeVisible();
  await page.getByRole('combobox', { name: 'Ngôn ngữ', exact: true }).selectOption('en');
  const preview = page.getByRole('region', {
    name: 'Mai Khue and selected field kit',
    exact: true,
  });
  await expect(preview).toContainText('Larger bag');
  await page.getByRole('radio', { name: /Quiet soles/ }).check();
  await expect(preview).toContainText('Quiet soles');
  await expect(page.getByRole('radio', { name: /Quiet soles/ })).toBeChecked();
  await expect(page.getByText('60% movement noise', { exact: true })).toBeVisible();
  await page.getByRole('textbox', { name: 'Shift code', exact: true }).fill('   ');
  await expect(page.getByRole('button', { name: 'Start run', exact: true })).toBeDisabled();
  await page.getByRole('textbox', { name: 'Shift code', exact: true }).fill('expedition-13');
  await page.getByRole('button', { name: 'Start run', exact: true }).click();
  await expect(page.getByTestId('lite-run')).toHaveAttribute('data-session-state', 'PLAYING');
  await expect(page.getByRole('region', { name: 'SHIFT OBJECTIVE', exact: true })).toContainText(
    'Explore the archive',
  );
  await expect(
    page.getByRole('complementary', { name: 'Artifact bag', exact: true }),
  ).toContainText('0/3 · 0.0/5 kg');
  await expect(page.getByTestId('lite-value')).toHaveText('0 / 70');
  await page.screenshot({ path: testInfo.outputPath('archive-english-quiet-kit.png') });
  await page.getByRole('button', { name: 'End this run', exact: true }).click();
  await page.getByRole('button', { name: 'Abandon shift', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Shift abandoned', exact: true })).toBeVisible();
  await expect(page.locator('canvas')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('keeps the expedition lobby usable on a narrow viewport in both languages', async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/#lite3d');
  for (const locale of ['vi', 'en']) {
    await page.locator('.lite-lobby-top select').selectOption(locale);
    const launch = page.getByRole('button', {
      name: locale === 'vi' ? 'Bắt đầu lượt' : 'Start run',
      exact: true,
    });
    await launch.scrollIntoViewIfNeeded();
    await expect(launch).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    const box = (await launch.boundingBox())!;
    expect(box.height).toBeGreaterThanOrEqual(44);
    expect(box.x + box.width).toBeLessThanOrEqual(390);
  }
  await page.screenshot({ path: testInfo.outputPath('archive-lobby-mobile.png'), fullPage: true });
});
test('shows the field guide before launching and pauses the run while reading it', async ({
  page,
}, testInfo) => {
  await page.goto('/#lite3d');
  const guide = page.getByRole('region', { name: 'Cách chơi', exact: true });
  await page.getByRole('button', { name: 'Cách chơi', exact: true }).click();
  await expect(guide).toBeVisible();
  await expect(guide).toContainText('bấm E một lần');
  await expect(guide).toContainText('70 điểm');
  await page.screenshot({ path: testInfo.outputPath('lite-how-to-play.png'), fullPage: true });
  await page.getByRole('button', { name: 'Đóng', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Cách chơi', exact: true })).toBeFocused();
  await start(page);
  await page.getByRole('button', { name: 'Cách chơi', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Ca trực đã tạm dừng', exact: true });
  await expect(dialog.getByRole('region', { name: 'Cách chơi', exact: true })).toBeVisible();
  await expect(page.getByTestId('lite-run')).toHaveAttribute('data-session-state', 'PAUSED');
  const time = await page.getByTestId('lite-timer').innerText();
  await page.getByRole('combobox', { name: 'Ngôn ngữ', exact: true }).selectOption('en');
  await expect(page.getByRole('region', { name: 'How to play', exact: true })).toContainText(
    'press E once',
  );
  await expect(page.getByTestId('lite-timer')).toHaveText(time);
  await page.getByRole('button', { name: 'Resume run', exact: true }).click();
  await expect(page.locator('canvas')).toBeFocused();
});

test('uses saved interaction bindings in the guide and the live pickup tip', async ({ page }) => {
  await page.goto('/#lite3d');
  await page.getByRole('button', { name: 'Thiết lập', exact: true }).click();
  await page.getByText('Đổi phím', { exact: true }).click();
  const interact = page.getByRole('textbox', { name: 'Tương tác', exact: true });
  await interact.focus();
  await page.keyboard.press('f');
  await expect(interact).toHaveValue('KeyF');
  await page.goto('/#lite3d');
  await page.getByRole('button', { name: 'Cách chơi', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Cách chơi', exact: true })).toContainText(
    'bấm F một lần',
  );
  await page.getByRole('button', { name: 'Đóng', exact: true }).click();
  await start(page);
  await go(page, -3, 4);
  await face(page, -3, 3, 0.55);
  await expect(page.getByTestId('lite-guidance')).toContainText('Bấm F');
  await expect(page.getByTestId('lite-target-item')).toContainText('Chuông Lệch');
  await expect(page.getByTestId('lite-target-item')).toContainText('25 điểm · 1.2 kg');
  await page.keyboard.press('f');
  await expect(page.getByTestId('lite-value')).toHaveText('25 / 70');
  await expect(page.getByTestId('lite-target-item')).toHaveCount(0);
});
test('prepares, walks to real loot, withdraws with it and starts a clean replay', async ({
  page,
}, testInfo) => {
  test.setTimeout(90000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await start(page);
  await go(page, -3, 4);
  await face(page, -3, 3, 0.55);
  await expect(page.getByRole('button', { name: 'Thu thập', exact: true })).toBeEnabled();
  await page.keyboard.press('e');
  await expect(page.getByTestId('lite-value')).toHaveText('25 / 70');
  await page.screenshot({ path: testInfo.outputPath('lite-collected.png') });
  await go(page, 0, 5.2);
  await page.keyboard.press('e');
  await expect(page.getByRole('button', { name: 'Xác nhận rút sớm', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Xác nhận rút sớm', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Rút sớm an toàn', exact: true })).toBeVisible({
    timeout: 15000,
  });
  await expect(page.getByTestId('lite-result-value')).toHaveText('25 / 70');
  await expect(page.locator('canvas')).toHaveCount(0);
  await page.getByRole('button', { name: 'Chơi lại cùng mã', exact: true }).click();
  await expect(page.locator('canvas')).toBeVisible({ timeout: 30000 });
  await expect(page.getByTestId('lite-value')).toHaveText('0 / 70');
  await expect(page.getByTestId('lite-health')).toHaveText('100');
  expect(errors).toEqual([]);
});
test('pauses, resumes, confirms abandonment and recovers from WebGL loss', async ({ page }) => {
  test.setTimeout(60000);
  await start(page);
  await page.getByRole('button', { name: 'Bật âm thanh', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Tắt âm thanh', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Tắt âm thanh', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(page.locator('canvas')).toBeFocused();
  await page.getByRole('button', { name: 'Tạm dừng / Thiết lập', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Ca trực đã tạm dừng' })).toBeVisible();
  const before = await page.getByTestId('lite-run').getAttribute('data-position');
  await page.keyboard.down('w');
  await page.waitForTimeout(400);
  await page.keyboard.up('w');
  expect(await page.getByTestId('lite-run').getAttribute('data-position')).toBe(before);
  await page.getByRole('button', { name: 'Tiếp tục lượt', exact: true }).click();
  await expect(page.locator('canvas')).toBeFocused();
  await page
    .locator('canvas')
    .evaluate((canvas) =>
      canvas.dispatchEvent(new Event('webglcontextlost', { cancelable: true })),
    );
  await expect(page.getByRole('alert').filter({ hasText: 'Không mở được cảnh 3D' })).toBeVisible();
  await page.getByRole('button', { name: 'Thử lại', exact: true }).click();
  await expect(page.locator('canvas')).toBeVisible({ timeout: 30000 });
  await page.getByRole('button', { name: 'Kết thúc lượt này', exact: true }).click();
  await page.getByRole('button', { name: 'Bỏ ca trực', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Đã bỏ ca trực', exact: true })).toBeVisible();
  await expect(page.getByTestId('lite-result-value')).toHaveText('0 / 70');
});
test('moves with arrows and requires a fresh key press after closing the menu', async ({
  page,
}) => {
  await start(page);
  const initial = await axis(page, 2);
  await page.locator('canvas').focus();
  await page.keyboard.down('ArrowUp');
  await expect.poll(() => axis(page, 2)).toBeLessThan(initial - 0.25);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: 'Ca trực đã tạm dừng' })).toBeVisible();
  await page.getByRole('button', { name: 'Tiếp tục lượt', exact: true }).click();
  await expect(page.locator('canvas')).toBeFocused();
  // Repeated keydown from the still-held key cannot revive a cleared input.
  const stopped = await axis(page, 2);
  await page.keyboard.down('ArrowUp');
  await page.waitForTimeout(350);
  expect(Math.abs((await axis(page, 2)) - stopped)).toBeLessThan(0.15);
  await page.keyboard.up('ArrowUp');
  await page.keyboard.down('ArrowDown');
  await expect.poll(() => axis(page, 2)).toBeGreaterThan(stopped + 0.25);
  await page.keyboard.up('ArrowDown');
});
test.describe('Lite touch', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
  test('releases the joystick on resize/menu and ignores the old finger after resuming', async ({
    page,
  }) => {
    await start(page);
    const stick = page.getByTestId('virtual-joystick');
    const box = (await stick.boundingBox())!;
    const cdp = await page.context().newCDPSession(page);
    const finger = { id: 7, x: box.x + box.width - 3, y: box.y + box.height / 2 };
    const initial = await axis(page, 0);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [finger] });
    await expect.poll(() => axis(page, 0)).toBeGreaterThan(initial + 0.25);
    await page.evaluate(() => window.dispatchEvent(new Event('resize')));
    expect(await stick.locator('span').evaluate((node) => node.style.transform)).toBe('');
    await page.waitForTimeout(150);
    const stopped = await axis(page, 0);
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ ...finger, x: finger.x - 5 }],
    });
    await page.waitForTimeout(250);
    expect(Math.abs((await axis(page, 0)) - stopped)).toBeLessThan(0.05);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [finger] });
    await expect.poll(() => axis(page, 0)).toBeGreaterThan(stopped + 0.25);
    await page
      .getByRole('button', { name: 'Tạm dừng / Thiết lập', exact: true })
      .dispatchEvent('click');
    await page.getByRole('button', { name: 'Tiếp tục lượt', exact: true }).click();
    await expect(page.locator('canvas')).toBeFocused();
    const resumed = await axis(page, 0);
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ ...finger, x: finger.x - 6 }],
    });
    await page.waitForTimeout(250);
    expect(Math.abs((await axis(page, 0)) - resumed)).toBeLessThan(0.15);
    expect(await stick.locator('span').evaluate((node) => node.style.transform)).toBe('');
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  });
  test('uses independent joystick/look pointers and keeps VI/EN controls within the viewport', async ({
    page,
  }, testInfo) => {
    test.setTimeout(60000);
    await start(page);
    const before = await axis(page, 0),
      stick = page.getByTestId('virtual-joystick'),
      box = (await stick.boundingBox())!;
    const cdp = await page.context().newCDPSession(page);
    const finger = { id: 41, x: box.x + box.width - 3, y: box.y + box.height / 2 };
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [finger] });
    await expect.poll(() => axis(page, 0)).toBeGreaterThan(before + 0.25);
    const initialYaw = Number(await page.getByTestId('lite-run').getAttribute('data-yaw'));
    const look = { id: 42, x: 235, y: 320 };
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [finger, look] });
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [finger, { ...look, x: 260 }],
    });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
    await expect
      .poll(async () =>
        Math.abs(Number(await page.getByTestId('lite-run').getAttribute('data-yaw')) - initialYaw),
      )
      .toBeGreaterThan(0.025);
    const stopped = await axis(page, 0);
    await page.waitForTimeout(250);
    expect(Math.abs((await axis(page, 0)) - stopped)).toBeLessThan(0.15);
    await page.screenshot({ path: testInfo.outputPath('lite-mobile.png') });
    for (const viewport of [
      { width: 390, height: 844 },
      { width: 844, height: 390 },
      { width: 768, height: 1024 },
    ]) {
      await page.setViewportSize(viewport);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
      ).toBe(true);
      const action = await page.getByRole('button', { name: 'Đèn ●', exact: true }).boundingBox();
      expect(action!.x).toBeGreaterThanOrEqual(0);
      expect(action!.x + action!.width).toBeLessThanOrEqual(viewport.width);
      const timer = (await page.getByTestId('lite-timer').boundingBox())!;
      expect(timer.height).toBeLessThanOrEqual(30); // Keep the countdown readable on one line.
    }
    await page.getByRole('button', { name: 'Tạm dừng / Thiết lập', exact: true }).tap();
    await page.getByRole('combobox', { name: 'Ngôn ngữ', exact: true }).selectOption('en');
    await page.getByRole('button', { name: 'Resume run', exact: true }).tap();
    await expect(page.getByRole('button', { name: 'Light ●', exact: true })).toBeVisible();
  });
});
test('can end a run while the 3D renderer chunk is still loading', async ({ page }) => {
  let release!: () => void;
  const waiting = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route('**/assets/LiteScene-*.js', async (route) => {
    await waiting;
    await route.continue().catch(() => {});
  });
  try {
    await page.goto('/#lite3d');
    await page.getByRole('button', { name: 'Bắt đầu lượt', exact: true }).click();
    await expect(page.getByTestId('lite-run')).toHaveAttribute('data-phase', 'Preparing');
    await page.getByRole('button', { name: 'Kết thúc lượt này', exact: true }).click();
    await page.getByRole('button', { name: 'Bỏ ca trực', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Đã bỏ ca trực', exact: true })).toBeVisible();
    await expect(page.locator('canvas')).toHaveCount(0);
  } finally {
    release();
  }
});

test('keeps one world through resize, pauses on focus/tab loss, and restarts after returning to preparation', async ({
  page,
}, testInfo) => {
  await start(page);
  const run = page.getByTestId('lite-run');
  await page.setViewportSize({ width: 960, height: 720 });
  await expect(run).toHaveAttribute('data-session-state', 'PLAYING');
  await expect(page.locator('canvas')).toHaveCount(1);
  await expect
    .poll(async () => {
      const box = await page.locator('canvas').boundingBox();
      return box !== null && box.width > 0 && box.width <= 960;
    })
    .toBe(true);
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await expect(run).toHaveAttribute('data-session-state', 'PAUSED');
  const time = await page.getByTestId('lite-timer').textContent();
  await page.waitForTimeout(1100);
  await expect(page.getByTestId('lite-timer')).toHaveText(time!);
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await expect(run).toHaveAttribute('data-session-state', 'PAUSED');
  await page.getByRole('button', { name: 'Tiếp tục lượt', exact: true }).click();
  await expect(run).toHaveAttribute('data-session-state', 'PLAYING');
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: true });
    document.dispatchEvent(new Event('visibilitychange'));
    delete (document as { hidden?: boolean }).hidden;
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect(run).toHaveAttribute('data-session-state', 'PAUSED');
  await page.getByRole('button', { name: 'Tiếp tục lượt', exact: true }).click();
  await expect(run).toHaveAttribute('data-session-state', 'PLAYING');
  await page.getByRole('button', { name: 'Kết thúc lượt này', exact: true }).click();
  await page.getByRole('button', { name: 'Bỏ ca trực', exact: true }).click();
  await expect(page.locator('canvas')).toHaveCount(0);
  await page.getByRole('button', { name: 'Chuẩn bị lượt mới', exact: true }).click();
  const station = page.getByRole('button', { name: 'Về bàn trực', exact: true });
  if (testInfo.config.metadata.solo === true) {
    await expect(station).toHaveCount(0);
    await expect(
      page.getByRole('heading', { name: 'Chuẩn bị ca trực', exact: true }),
    ).toBeVisible();
  } else {
    await station.click();
    await expect(page).not.toHaveURL(/#lite/);
    await page.keyboard.press('Escape');
    await expect(page.locator('canvas')).toHaveCount(0);
  }
  // Enter again after menu cleanup: the previous lease and listeners cannot block a new run.
  await start(page);
  await expect(page.locator('canvas')).toHaveCount(1);
});
