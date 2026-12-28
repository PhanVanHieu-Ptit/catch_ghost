import { test, expect, type Page } from '@playwright/test';
async function start(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Nhận ca', exact: true }).click();
  await expect(page.getByTestId('mini2d-run')).toHaveAttribute('data-state', 'playing', {
    timeout: 30000,
  });
}
async function position(page: Page) {
  const [x, y] = (await page.getByTestId('mini2d-run').getAttribute('data-position'))!
    .split(',')
    .map(Number);
  return { x: x!, y: y! };
}
async function go(page: Page, x: number, y: number) {
  const canvas = page.locator('canvas'),
    box = (await canvas.boundingBox())!,
    scale = Math.min(box.width / 1600, box.height / 1000);
  await page.keyboard.down('Shift');
  await page.mouse.click(
    box.x + box.width / 2 + (x - 800) * scale,
    box.y + box.height / 2 + (y - 500) * scale,
  );
  await expect
    .poll(
      async () => {
        const p = await position(page);
        const stamina = Number(await page.locator('.mini-profile meter').getAttribute('value'));
        const danger = await page.locator('.mini-danger.is-alert').count();
        if (danger || stamina > 65) await page.keyboard.down('Shift');
        else await page.keyboard.up('Shift');
        return Math.hypot(p.x - x, p.y - y);
      },
      { timeout: 20000, intervals: [100] },
    )
    .toBeLessThan(15);
  await page.keyboard.up('Shift');
}
test('opens the illustrated 2D player build, starts real movement, and loads no 3D character model', async ({
  page,
}, info) => {
  const errors: string[] = [],
    requests: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('request', (r) => requests.push(r.url()));
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'DẠ HÀNH', exact: true })).toBeVisible();
  await page.screenshot({ path: info.outputPath('mini2d-intro.png'), fullPage: true });
  await page.getByRole('button', { name: 'Nhận ca', exact: true }).click();
  await expect(page.getByTestId('mini2d-run')).toHaveAttribute('data-state', 'playing', {
    timeout: 30000,
  });
  await page.screenshot({ path: info.outputPath('mini2d-playing.png'), fullPage: true });
  const before = await position(page);
  await page.locator('canvas').focus();
  await page.keyboard.down('ArrowDown');
  await expect.poll(async () => (await position(page)).y - before.y).toBeGreaterThan(15);
  await page.keyboard.up('ArrowDown');
  expect(requests.some((url) => /\.glb(?:\?|$)/.test(url))).toBe(false);
  expect(errors).toEqual([]);
});
test('walks the actual map, collects three different relics and returns through the real exit', async ({
  page,
}, info) => {
  test.setTimeout(100000);
  await start(page);
  await page.keyboard.press('u');
  await expect(page.getByTestId('mini2d-run')).toHaveAttribute('data-light', 'false');
  for (const [i, [x, y]] of [
    [795, 575],
    [378, 615],
    [418, 320],
  ].entries()) {
    await go(page, x!, y!);
    await page.keyboard.press('e');
    await expect(page.getByTestId('mini2d-count')).toHaveText(`${i + 1}/3`);
  }
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('mini2d-run')).toHaveAttribute('data-state', 'paused');
  await page.screenshot({ path: info.outputPath('mini2d-bag-ready.png'), fullPage: true });
  await page.getByRole('button', { name: 'Tiếp tục ca', exact: true }).click();
  await go(page, 800, 300);
  await page.keyboard.press('e');
  await expect(page.getByTestId('mini2d-operation')).toHaveAttribute('data-phase', 'linking');
  // React to a real interrupted signal; retry while damage grace provides an opening.
  await expect
    .poll(
      async () => {
        const operation = page.getByTestId('mini2d-operation');
        const phase = await operation.getAttribute('data-phase');
        if (phase === 'search') await page.keyboard.press('e');
        return phase;
      },
      { timeout: 10000, intervals: [100] },
    )
    .toBe('escape');
  await expect(page.getByTestId('mini2d-escape-timer')).toBeVisible();
  await page.screenshot({ path: info.outputPath('mini2d-escape.png'), fullPage: true });
  await go(page, 250, 890);
  await page.keyboard.press('e');
  await expect(page.getByTestId('mini2d-results')).toHaveAttribute('data-outcome', 'success', {
    timeout: 10000,
  });
  await expect(page.getByTestId('mini2d-score')).toHaveText('105');
  await page.screenshot({ path: info.outputPath('mini2d-success.png'), fullPage: true });
  await page.getByRole('button', { name: 'Ghi lại lời gọi, chưa đáp', exact: true }).click();
  await expect(page.getByTestId('mini2d-decision')).toContainText('Khuê giữ máy thu mở');
  await expect(page.getByRole('button', { name: /Hồ sơ tiếp theo/ })).toBeVisible();
  await page.getByRole('button', { name: 'Nhật ký', exact: true }).click();
  await expect(page.getByTestId('story-clue')).toHaveCount(3);
  await expect(page.getByText('Vé đi chưa có nơi đến', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Đóng nhật ký', exact: true }).first().click();
  await page.getByRole('button', { name: 'Chơi lại ca này', exact: true }).click();
  await expect(page.getByTestId('mini2d-run')).toHaveAttribute('data-state', 'playing');
  await expect(page.getByTestId('mini2d-count')).toHaveText('0/3');
});
test('pauses time, changes settings without resetting a run, and confirms an early return', async ({
  page,
}) => {
  await start(page);
  await page.getByRole('button', { name: 'Bật âm thanh', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Tắt âm thanh', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Tắt âm thanh', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Bật âm thanh', exact: true })).toBeVisible();
  await page.locator('canvas').focus();
  await page.keyboard.press('ArrowDown', { delay: 250 });
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('mini2d-run')).toHaveAttribute('data-state', 'paused');
  const before = await position(page);
  const clock = await page.getByTestId('mini2d-timer').textContent();
  await page.getByRole('checkbox', { name: 'Giảm chuyển động', exact: true }).check();
  await page.waitForTimeout(300);
  expect(await page.getByTestId('mini2d-timer').textContent()).toBe(clock);
  expect(await position(page)).toEqual(before);
  await page.getByRole('button', { name: 'Tiếp tục ca', exact: true }).click();
  await expect(page.getByTestId('mini2d-run')).toHaveAttribute('data-state', 'playing');
  await page.keyboard.press('e');
  await page.getByRole('button', { name: 'Rút về', exact: true }).click();
  await expect(page.getByTestId('mini2d-results')).toHaveAttribute('data-outcome', 'withdrawn');
});
test('keeps narrow-screen controls and VI/EN settings usable', async ({ page }, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Nhận ca', exact: true }).click();
  await expect(page.getByTestId('mini2d-run')).toHaveAttribute('data-state', 'playing', {
    timeout: 30000,
  });
  const stick = (await page.getByTestId('virtual-joystick').boundingBox())!;
  const before = await position(page);
  await page.mouse.move(stick.x + stick.width / 2, stick.y + stick.height * 0.8);
  await page.mouse.down();
  await expect.poll(async () => (await position(page)).y - before.y).toBeGreaterThan(12);
  await page.mouse.up();
  await page.screenshot({ path: info.outputPath('mini2d-mobile.png'), fullPage: true });
  await page.getByRole('button', { name: 'Tạm dừng', exact: true }).click();
  await page.getByLabel('Ngôn ngữ', { exact: true }).selectOption('en');
  await page.getByRole('button', { name: 'Continue shift', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Pause', exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(
    true,
  );
});
test('reports an art load failure and retries into a fresh playable run', async ({ page }) => {
  await page.route('**/mini2d/mai-khue.png', (r) => r.abort());
  await page.goto('/');
  await page.getByRole('button', { name: 'Nhận ca', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Chưa tải được');
  await page.unroute('**/mini2d/mai-khue.png');
  await page.getByRole('button', { name: 'Thử lại', exact: true }).click();
  await expect(page.getByTestId('mini2d-run')).toHaveAttribute('data-state', 'playing', {
    timeout: 30000,
  });
});

test('keeps a loading run paused when its art becomes ready', async ({ page }) => {
  let release: (() => void) | undefined;
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route('**/mini2d/mai-khue.png', async (route) => {
    await held;
    await route.continue();
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Nhận ca', exact: true }).click();
  await expect(page.getByTestId('mini2d-run')).toHaveAttribute('data-state', 'loading');
  await page.keyboard.press('Escape');
  release!();
  await expect(page.getByTestId('mini2d-run')).toHaveAttribute('data-state', 'paused');
  const before = await position(page);
  await page.waitForTimeout(300);
  expect(await position(page)).toEqual(before);
  await expect(page.getByTestId('mini2d-timer')).toHaveText('03:00');
  await page.getByRole('button', { name: 'Tiếp tục ca', exact: true }).click();
  await expect(page.getByTestId('mini2d-run')).toHaveAttribute('data-state', 'playing');
});
