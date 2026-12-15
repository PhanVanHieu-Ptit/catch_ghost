import { expect, test, type Page } from '@playwright/test';
async function open(page: Page) {
  await page.goto('/#economy');
  await page.getByRole('combobox', { name: 'Language', exact: true }).selectOption('en');
  await expect(page.getByRole('heading', { name: 'Supply & Archives', exact: true })).toBeVisible();
  await expect(page.locator('main').getByRole('status')).toContainText('Auto-saved');
}
test('buys, crafts, upgrades the actual cabinet and restores the IndexedDB save after reload', async ({
  page,
}, info) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await open(page);
  await expect(page.getByTestId('balance-credits')).toHaveText('60');
  const cell = page
    .getByRole('article')
    .filter({ has: page.getByRole('heading', { name: 'Field cell', exact: true }) });
  await cell.getByRole('button', { name: 'Buy', exact: true }).click();
  await expect(page.getByTestId('stock-field-cell')).toHaveText('1');
  await expect(page.getByTestId('balance-credits')).toHaveText('40');
  await page.getByRole('button', { name: 'Crafting', exact: true }).click();
  await page
    .getByRole('article')
    .filter({ hasText: 'Craft field cell' })
    .getByRole('button', { name: 'Craft', exact: true })
    .click();
  await expect(page.getByTestId('stock-field-cell')).toHaveText('2');
  await expect(page.getByTestId('balance-materials')).toHaveText('4');
  await page.getByRole('button', { name: 'Collection', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Display', exact: true }).first()).toBeDisabled();
  await page.getByRole('button', { name: 'Upgrade', exact: true }).click();
  await expect(page.getByText('Level 1/3', { exact: true })).toBeVisible();
  await expect(page.getByTestId('balance-credits')).toHaveText('5');
  await page.reload();
  await expect(page.locator('main').getByRole('status')).toContainText('Auto-saved');
  await expect(page.getByTestId('stock-field-cell')).toHaveText('2');
  await page.getByRole('button', { name: 'Collection', exact: true }).click();
  await expect(page.getByText('Level 1/3', { exact: true })).toBeVisible();
  await page.screenshot({ path: info.outputPath('economy-collection.png'), fullPage: true });
  expect(errors).toEqual([]);
});
test('exports/imports a backup bundle and quarantines damaged IndexedDB data', async ({ page }) => {
  await open(page);
  await page.getByText('Export save & backup', { exact: true }).click();
  await page.getByRole('button', { name: 'Export JSON', exact: true }).click();
  const box = page.getByRole('textbox', { name: 'JSON data', exact: true });
  await expect(box).not.toHaveValue('');
  const exported = await box.inputValue();
  expect(JSON.parse(JSON.parse(exported).main).schemaVersion).toBe(2);
  await box.fill('{broken');
  await page.getByRole('button', { name: 'Restore JSON', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Invalid');
  await box.fill(exported);
  await page.getByRole('button', { name: 'Restore JSON', exact: true }).click();
  await expect(page.getByRole('alert')).toHaveCount(0);
  await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const r = indexedDB.open('da-hanh.progression', 1);
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
    await new Promise<void>((resolve) => {
      const tx = db.transaction('saves', 'readwrite'),
        store = tx.objectStore('saves');
      const r = store.get('solo');
      r.onsuccess = () => store.put({ ...r.result, main: '{corrupt' }, 'solo');
      tx.oncomplete = () => resolve();
    });
    db.close();
  });
  await page.reload();
  await expect(page.locator('main').getByRole('status')).toContainText('Backup recovered');
  await expect(page.getByTestId('balance-credits')).toHaveText('60');
});
test('has usable narrow layouts and never enables purchases beyond the available budget', async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page);
  await page.getByRole('spinbutton', { name: 'Quantity', exact: true }).fill('99');
  for (const button of await page.getByRole('button', { name: 'Buy', exact: true }).all())
    await expect(button).toBeDisabled();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: info.outputPath('economy-mobile.png'), fullPage: true });
});
test('online wallet persists across reconnect and remains separate from solo save', async ({
  page,
}) => {
  test.skip(!process.env.ECONOMY_E2E_DATABASE_URL, 'Requires a PostgreSQL test server');
  await open(page);
  await page.getByRole('button', { name: 'Online account', exact: true }).click();
  await page.getByRole('button', { name: 'Connect account', exact: true }).click();
  await expect(page.locator('main').getByRole('status')).toContainText('Synced with server');
  await page
    .getByRole('article')
    .filter({ has: page.getByRole('heading', { name: 'Field cell', exact: true }) })
    .getByRole('button', { name: 'Buy', exact: true })
    .click();
  await expect(page.getByTestId('balance-credits')).toHaveText('40');
  await page.reload();
  await expect(page.locator('main').getByRole('status')).toContainText('Auto-saved');
  await expect(page.getByTestId('balance-credits')).toHaveText('60');
  await page.getByRole('button', { name: 'Online account', exact: true }).click();
  await page.getByRole('button', { name: 'Connect account', exact: true }).click();
  await expect(page.getByTestId('balance-credits')).toHaveText('40');
  await expect(page.getByTestId('stock-field-cell')).toHaveText('1');
});
