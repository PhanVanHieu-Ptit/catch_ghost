import { expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';

test('recreates Station Zero, inspects rooms/layers, exports and reloads its seed', async ({
  page,
}, testInfo) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/#station');
  await page.getByText('Phòng thử nghiệm', { exact: true }).click();
  await page.getByRole('button', { name: 'Kiểm định bản đồ', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Ga tàu số 0', exact: true })).toBeVisible();
  await page.getByRole('textbox', { name: 'Seed bản đồ', exact: true }).fill('ga-0-e2e-2042');
  await page.getByRole('button', { name: 'Tái tạo từ seed', exact: true }).click();
  const hash = await page.getByTestId('map-hash').textContent();
  await expect(page.locator('main').getByRole('status')).toContainText('Bản đồ hợp lệ');
  await page.getByRole('button', { name: 'Tái tạo từ seed', exact: true }).click();
  await expect(page.getByTestId('map-hash')).toHaveText(hash!);
  const secret = page.getByRole('button', { name: /Khu vực bí mật/ });
  await secret.click();
  await expect(secret).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('checkbox', { name: 'Va chạm', exact: true }).check();
  await expect(page.locator('svg .map-collider').first()).toBeVisible();
  await expect(page.locator('svg .map-route')).toBeVisible();
  await page.getByRole('checkbox', { name: 'Đường tới extraction', exact: true }).uncheck();
  await expect(page.locator('svg .map-route')).toHaveCount(0);
  await page.screenshot({ path: testInfo.outputPath('station-zero-2d.png'), fullPage: true });
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Tải dữ liệu JSON', exact: true }).click();
  const download = await downloadPromise,
    downloaded = JSON.parse(await readFile((await download.path())!, 'utf8')) as {
      map: { hash: string };
      validation: { valid: boolean };
    };
  expect(downloaded.map.hash).toBe(hash);
  expect(downloaded.validation.valid).toBe(true);
  const link = await page
    .getByRole('link', { name: 'Liên kết tái tạo', exact: true })
    .getAttribute('href');
  expect(link).toContain('algorithm=1');
  await page.reload();
  await expect(page.getByTestId('map-hash')).toHaveText(hash!);
  await page.getByRole('button', { name: 'Không gian 3D', exact: true }).click();
  await expect(page.locator('canvas')).toBeVisible({ timeout: 30000 });
  // Wait for a real WebGL frame rather than an empty canvas allocation.
  await expect
    .poll(() =>
      page
        .locator('canvas')
        .evaluate((canvas) =>
          Boolean(
            (canvas as HTMLCanvasElement)
              .getContext('webgl2')
              ?.getParameter(WebGL2RenderingContext.CURRENT_PROGRAM),
          ),
        ),
    )
    .toBe(true);
  await page.screenshot({ path: testInfo.outputPath('station-zero-3d.png'), fullPage: true });
  await page.getByRole('button', { name: 'Mặt bằng 2D', exact: true }).click();
  await expect(page.locator('canvas')).toHaveCount(0);
  await page.getByRole('button', { name: 'Seed mới', exact: true }).click();
  await expect(page.getByTestId('map-hash')).not.toHaveText(hash!);
  await page.getByRole('button', { name: 'Trở về trạm', exact: true }).click();
  await page.getByText('Phòng thử nghiệm', { exact: true }).click();
  await expect(page.getByRole('button', { name: 'Kiểm định bản đồ', exact: true })).toBeVisible();
  expect(errors).toEqual([]);
});

test('handles invalid/versioned seeds and allows correction without a page reload', async ({
  page,
}) => {
  await page.goto('/#map=bad-version&algorithm=999&kit=station-zero&version=1.0.0');
  await expect(page.getByRole('alert')).toContainText('Không thể sinh bản đồ');
  await page.getByRole('textbox', { name: 'Seed bản đồ', exact: true }).fill('corrected');
  await page.getByRole('button', { name: 'Tái tạo từ seed', exact: true }).click();
  await expect(page.locator('main').getByRole('status')).toContainText('Bản đồ hợp lệ');
  await page.getByRole('textbox', { name: 'Seed bản đồ', exact: true }).fill('   ');
  await page.getByRole('button', { name: 'Tái tạo từ seed', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Nhập seed từ 1–128 ký tự');
  await page.getByRole('button', { name: 'Seed mới', exact: true }).click();
  await expect(page.locator('main').getByRole('status')).toContainText('Bản đồ hợp lệ');
});

test('follows a new map link while the app is already open', async ({ page }) => {
  await page.goto('/#station');
  await page.getByText('Phòng thử nghiệm', { exact: true }).click();
  await expect(page.getByRole('button', { name: 'Kiểm định bản đồ', exact: true })).toBeVisible();
  await page.goto('/#map=first-linked-seed');
  await expect(page.getByRole('textbox', { name: 'Seed bản đồ', exact: true })).toHaveValue(
    'first-linked-seed',
  );
  const first = await page.getByTestId('map-hash').textContent();
  await page.goto('/#map=second-linked-seed');
  await expect(page.getByRole('textbox', { name: 'Seed bản đồ', exact: true })).toHaveValue(
    'second-linked-seed',
  );
  await expect(page.getByTestId('map-hash')).not.toHaveText(first!);
  await page.goBack();
  await expect(page.getByTestId('map-hash')).toHaveText(first!);
});

test('localizes diagnostics in English', async ({ page }) => {
  await page.goto('/#station');
  await page.getByText('Phòng thử nghiệm', { exact: true }).click();
  await page.getByRole('combobox', { name: 'Ngôn ngữ', exact: true }).selectOption('en');
  await page.getByRole('button', { name: 'Map diagnostics', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Station Zero', exact: true })).toBeVisible();
  await expect(page.locator('main').getByRole('status')).toContainText('Map valid');
  await expect(page.getByRole('button', { name: /Secret area/ })).toBeVisible();
});

test.describe('map diagnostics touch viewport', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
  test('keeps all controls reachable and recreates a seed on mobile', async ({
    page,
  }, testInfo) => {
    await page.goto('/#map=mobile-seed');
    await expect(page.getByRole('heading', { name: 'Ga tàu số 0', exact: true })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    const hash = await page.getByTestId('map-hash').textContent();
    await page.getByRole('button', { name: 'Tái tạo từ seed', exact: true }).tap();
    await expect(page.getByTestId('map-hash')).toHaveText(hash!);
    const secret = page.getByRole('button', { name: /Khu vực bí mật/ });
    await secret.tap();
    await expect(secret).toHaveAttribute('aria-pressed', 'true');
    await page.screenshot({ path: testInfo.outputPath('station-zero-mobile.png'), fullPage: true });
  });
});
