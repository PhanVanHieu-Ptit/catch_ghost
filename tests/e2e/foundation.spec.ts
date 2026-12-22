import { expect, test, type Page } from '@playwright/test';
async function openConnection(page: Page) {
  await page.goto('/#station');
  await page.getByRole('button', { name: 'Cài đặt', exact: true }).click();
  await page.getByRole('tab', { name: 'Kết nối', exact: true }).click();
}
test('checks a real server and switches language', async ({ page }) => {
  await openConnection(page);
  await page.getByRole('button', { name: 'Kiểm tra kết nối' }).click();
  await expect(page.getByText('Máy chủ đang hoạt động', { exact: true })).toBeVisible();
  await page.getByRole('combobox', { name: 'Ngôn ngữ' }).selectOption('en');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.getByText('Server is available', { exact: true })).toBeVisible();
});
test('shows a recoverable failure when the server cannot be reached', async ({ page }) => {
  await page.route('**/health', (route) => route.abort());
  await openConnection(page);
  await page.getByRole('button', { name: 'Kiểm tra kết nối' }).click();
  await expect(page.getByRole('alert')).toContainText('Không thể kết nối');
  await page.unroute('**/health');
  await page.getByRole('button', { name: 'Thử lại' }).click();
  await expect(page.getByText('Máy chủ đang hoạt động', { exact: true })).toBeVisible();
});
