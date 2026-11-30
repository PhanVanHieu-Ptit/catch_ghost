import { expect, test } from '@playwright/test';

test('checks a real server and switches language', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Dạ Hành');
  await page.getByRole('button', { name: 'Kiểm tra kết nối' }).click();
  await expect(page.getByRole('status')).toHaveText('Máy chủ đang hoạt động');
  await page.getByRole('combobox').selectOption('en');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.getByRole('status')).toHaveText('Server is available');
});

test('shows a recoverable failure when the server cannot be reached', async ({ page }) => {
  await page.route('**/health', (route) => route.abort());
  await page.goto('/');
  await page.getByRole('button', { name: 'Kiểm tra kết nối' }).click();
  await expect(page.getByRole('status')).toContainText('Không thể kết nối');
  await page.unroute('**/health');
  await page.getByRole('button', { name: 'Kiểm tra kết nối' }).click();
  await expect(page.getByRole('status')).toHaveText('Máy chủ đang hoạt động');
});
