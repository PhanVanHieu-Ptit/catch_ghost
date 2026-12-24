import { expect, test } from '@playwright/test';

test('player entry keeps legacy links in solo and makes no backend requests', async ({
  page,
  baseURL,
}) => {
  const errors: string[] = [];
  const external: string[] = [];
  const origin = new URL(baseURL!).origin;
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('response', (response) => {
    if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`);
  });
  page.on('request', (request) => {
    if (!request.url().startsWith(origin + '/')) external.push(request.url());
  });
  page.on('websocket', (socket) => external.push(socket.url()));
  for (const hash of ['', '#lite', '#station', '#lobby', '#base']) {
    await page.goto('/' + hash);
    await expect(
      page.getByRole('heading', { name: 'Chuẩn bị ca trực', exact: true }),
    ).toBeVisible();
    await expect(page.getByRole('button', { name: 'Về bàn trực', exact: true })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Bắt đầu lượt', exact: true })).toBeEnabled();
  }
  await page.getByRole('button', { name: 'Bắt đầu lượt', exact: true }).click();
  await expect(page.getByTestId('lite-run')).toHaveAttribute('data-session-state', 'PLAYING');
  await page.getByRole('button', { name: 'Kết thúc lượt này', exact: true }).click();
  await page.getByRole('button', { name: 'Bỏ ca trực', exact: true }).click();
  await page.getByRole('button', { name: 'Chuẩn bị lượt mới', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Chuẩn bị ca trực', exact: true })).toBeVisible();
  expect(errors).toEqual([]);
  expect(external).toEqual([]);
});

test('preparation settings persist on reload and match the real pause settings', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Thiết lập', exact: true }).click();
  let settings = page.getByRole('dialog', { name: 'Thiết lập', exact: true });
  await settings.getByRole('slider', { name: 'Độ nhạy nhìn', exact: true }).fill('1.4');
  await settings.getByRole('checkbox', { name: 'Giảm chuyển động', exact: true }).check();
  await settings.getByRole('checkbox', { name: 'Phụ đề sự kiện', exact: true }).uncheck();
  await settings.getByRole('slider', { name: 'Nhạc nền', exact: true }).fill('0.17');
  await settings.getByRole('combobox', { name: 'Ngôn ngữ', exact: true }).selectOption('en');
  settings = page.getByRole('dialog', { name: 'Settings', exact: true });
  await settings.getByRole('button', { name: 'Close', exact: true }).click();
  await page.reload();
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  settings = page.getByRole('dialog', { name: 'Settings', exact: true });
  await expect(settings.getByRole('slider', { name: 'Look sensitivity', exact: true })).toHaveValue(
    '1.4',
  );
  await expect(
    settings.getByRole('checkbox', { name: 'Reduce motion', exact: true }),
  ).toBeChecked();
  await expect(
    settings.getByRole('checkbox', { name: 'Event captions', exact: true }),
  ).not.toBeChecked();
  await expect(settings.getByRole('slider', { name: 'Music volume', exact: true })).toHaveValue(
    '0.17',
  );
  await settings.getByRole('button', { name: 'Close', exact: true }).click();
  await page.getByRole('button', { name: 'Start run', exact: true }).click();
  await expect(page.getByTestId('lite-run')).toHaveAttribute('data-session-state', 'PLAYING');
  await page.getByRole('button', { name: 'Pause / Settings', exact: true }).click();
  settings = page.getByRole('dialog', { name: 'Shift paused', exact: true });
  await expect(settings.getByRole('slider', { name: 'Look sensitivity', exact: true })).toHaveValue(
    '1.4',
  );
  await expect(
    settings.getByRole('checkbox', { name: 'Reduce motion', exact: true }),
  ).toBeChecked();
  await expect(
    settings.getByRole('checkbox', { name: 'Event captions', exact: true }),
  ).not.toBeChecked();
  await expect(settings.getByRole('slider', { name: 'Music volume', exact: true })).toHaveValue(
    '0.17',
  );
  await settings.getByRole('checkbox', { name: 'Event captions', exact: true }).check();
  await settings.getByRole('button', { name: 'Resume run', exact: true }).click();
  await expect(page.locator('canvas')).toBeFocused();
});

test('three consecutive runs reset results, movement, health, bag and muted audio', async ({
  page,
}) => {
  test.setTimeout(60000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/');
  await page.getByRole('button', { name: 'Bắt đầu lượt', exact: true }).click();
  for (let round = 0; round < 3; round++) {
    const run = page.getByTestId('lite-run');
    await expect(run).toHaveAttribute('data-session-state', 'PLAYING');
    await expect(page.getByTestId('lite-value')).toHaveText('0 / 70');
    await expect(page.getByTestId('lite-health')).toHaveText('100');
    await expect(page.getByRole('button', { name: 'Bật âm thanh', exact: true })).toBeVisible();
    const start = (await run.getAttribute('data-position'))!.split(',').map(Number);
    await page.locator('canvas').focus();
    await page.keyboard.down('w');
    try {
      await expect
        .poll(async () => {
          const current = (await run.getAttribute('data-position'))!.split(',').map(Number);
          return Math.hypot(current[0]! - start[0]!, current[2]! - start[2]!);
        })
        .toBeGreaterThan(0.2);
    } finally {
      await page.keyboard.up('w');
    }
    await page.getByRole('button', { name: 'Kết thúc lượt này', exact: true }).click();
    await page.getByRole('button', { name: 'Bỏ ca trực', exact: true }).click();
    await expect(page.locator('.lite-results')).toHaveAttribute('data-outcome', 'Abandoned');
    await expect(page.getByTestId('lite-result-value')).toHaveText('0 / 70');
    await expect(page.locator('canvas')).toHaveCount(0);
    if (round < 2)
      await page.getByRole('button', { name: 'Chơi lại cùng mã', exact: true }).click();
  }
  expect(errors).toEqual([]);
});
