import { expect, test } from '@playwright/test';

test('scene navigation follows hash, back, forward, reload and explicit exits from economy', async ({
  page,
}) => {
  await page.goto('/#economy');
  await page.getByRole('combobox', { name: 'Language', exact: true }).selectOption('en');
  await expect(page.getByRole('heading', { name: 'Supply & Archives', exact: true })).toBeVisible();
  await page.evaluate(() => {
    location.hash = '';
  });
  await expect(page.getByRole('heading', { name: 'DẠ HÀNH', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Supply & Archives', exact: true })).toHaveCount(
    0,
  );
  await page.goBack();
  await expect(page.getByRole('heading', { name: 'Supply & Archives', exact: true })).toBeVisible();
  await page.goForward();
  await expect(page.getByRole('heading', { name: 'DẠ HÀNH', exact: true })).toBeVisible();
  await page.evaluate(() => {
    location.hash = 'economy';
  });
  await expect(page.getByRole('heading', { name: 'Supply & Archives', exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Supply & Archives', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Back to station', exact: true }).click();
  await expect(page.locator('.app-shell')).toBeVisible();
  await expect(page).toHaveURL(/#station$/);
});

test('shared audio intent keeps Lite muted through gestures, pause/resume and replay', async ({
  page,
}) => {
  test.setTimeout(60000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.addInitScript(() => {
    const contexts: AudioContext[] = [];
    Object.defineProperty(window, '__audioContexts', { value: contexts });
    window.AudioContext = new Proxy(AudioContext, {
      construct(target, args) {
        const context = Reflect.construct(target, args) as AudioContext;
        contexts.push(context);
        return context;
      },
    });
  });
  await page.goto('/#station');
  const dock = page.getByRole('complementary', { name: 'Âm thanh', exact: true });
  await dock.locator(':scope > details > summary').click();
  await dock.getByRole('button', { name: 'Bật âm thanh', exact: true }).click();
  await expect(dock.getByRole('button', { name: 'Tắt âm thanh', exact: true })).toBeVisible();
  await page.evaluate(() => {
    location.hash = 'lite';
  });
  await page.getByRole('button', { name: 'Bắt đầu lượt', exact: true }).click();
  await expect(page.getByTestId('lite-run')).toHaveAttribute('data-phase', 'Exploring', {
    timeout: 30000,
  });
  const run = page.getByTestId('lite-run');
  // Start a scene context explicitly even on browsers that don't autoplay on the start gesture.
  const enable = run.getByRole('button', { name: 'Bật âm thanh', exact: true });
  if (await enable.isVisible()) await enable.click();
  await run.getByRole('button', { name: 'Tắt âm thanh', exact: true }).click();
  await page.locator('canvas').focus();
  await page.keyboard.press('w');
  await run.getByRole('button', { name: 'Tạm dừng / Thiết lập', exact: true }).click();
  await page.getByRole('button', { name: 'Tiếp tục lượt', exact: true }).click();
  await expect(run.getByRole('button', { name: 'Bật âm thanh', exact: true })).toBeVisible();
  const noRunningContext = () =>
    page.evaluate(() =>
      (window as unknown as { __audioContexts: AudioContext[] }).__audioContexts.every(
        (ctx) => ctx.state !== 'running',
      ),
    );
  await expect.poll(noRunningContext).toBe(true);
  await run.getByRole('button', { name: 'Kết thúc lượt này', exact: true }).click();
  await page.getByRole('button', { name: 'Bỏ ca trực', exact: true }).click();
  await page.getByRole('button', { name: 'Chơi lại cùng mã', exact: true }).click();
  await expect(page.getByTestId('lite-run')).toHaveAttribute('data-phase', 'Exploring', {
    timeout: 30000,
  });
  await page.locator('canvas').focus();
  await page.keyboard.press('w');
  await expect.poll(noRunningContext).toBe(true);
  expect(errors).toEqual([]);
});
