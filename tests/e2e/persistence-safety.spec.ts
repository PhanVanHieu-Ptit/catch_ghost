import { expect, test, type Page } from '@playwright/test';
type SaveSlots = { main: string | null; backup: string | null; quarantine: string | null };

async function open(page: Page) {
  await page.goto('/#economy');
  await page.getByRole('combobox', { name: 'Language', exact: true }).selectOption('en');
  await expect(page.locator('main').getByRole('status')).toContainText('Auto-saved');
}

/** Uses the browser's real IndexedDB transaction and waits for its commit. */
async function slots(page: Page, replacement: SaveSlots | null = null): Promise<SaveSlots> {
  return page.evaluate(async (replacement) => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('da-hanh.progression', 1);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    try {
      return await new Promise<SaveSlots>((resolve, reject) => {
        const tx = db.transaction('saves', replacement ? 'readwrite' : 'readonly');
        const store = tx.objectStore('saves');
        let result: SaveSlots;
        if (replacement) store.put(replacement, 'solo');
        const request = store.get('solo');
        request.onsuccess = () => {
          result = request.result as SaveSlots;
        };
        tx.oncomplete = () => resolve(result);
        tx.onabort = tx.onerror = () => reject(tx.error);
      });
    } finally {
      db.close();
    }
  }, replacement);
}

test('migrates a v1 fixture in real IndexedDB and retains the original backup after reload', async ({
  page,
}) => {
  await open(page);
  const wallet = { credits: 137, research: 2042, materials: 13 };
  const legacy = JSON.stringify({
    schemaVersion: 1,
    contentVersion: 'economy-1.0.0',
    revision: 0,
    ...wallet,
  });
  await slots(page, { main: legacy, backup: null, quarantine: null });
  await page.reload();
  await expect(page.getByTestId('balance-credits')).toHaveText(String(wallet.credits));
  await expect(page.getByTestId('balance-research')).toHaveText('2,042');
  const migrated = await slots(page);
  expect(JSON.parse(migrated.main!).schemaVersion).toBe(2);
  expect(JSON.parse(migrated.main!).economy.wallet).toEqual({ ...wallet, fragments: 0 });
  expect(migrated.backup).toBe(legacy);
  await page.reload();
  await expect(page.locator('main').getByRole('status')).toContainText('Auto-saved');
  expect(await slots(page)).toEqual(migrated);
});

test('does not overwrite a future-version save with a stale backup on reload or retry', async ({
  page,
}) => {
  await open(page);
  const initial = await slots(page);
  const future = {
    ...initial,
    main: JSON.stringify({ ...JSON.parse(initial.main!), schemaVersion: 99 }),
  };
  await slots(page, future);
  for (let i = 0; i < 2; i++) {
    await page.reload();
    await expect(page.getByRole('alert')).toBeVisible();
    expect(await slots(page)).toEqual(future);
  }
});

test('serializes two tabs buying at the same revision without losing or duplicating inventory', async ({
  page,
  context,
}) => {
  const second = await context.newPage();
  try {
    await open(page);
    await open(second);
    const buy = (p: Page) =>
      p
        .getByRole('article')
        .filter({ has: p.getByRole('heading', { name: 'Field cell', exact: true }) })
        .getByRole('button', { name: 'Buy', exact: true });
    await Promise.all([buy(page).click(), buy(second).click()]);
    await expect.poll(async () => JSON.parse((await slots(page)).main!).revision).toBe(2);
    await expect
      .poll(
        async () =>
          (await page.getByRole('alert').count()) + (await second.getByRole('alert').count()),
      )
      .toBe(1);
    for (const tab of [page, second]) {
      await tab.reload();
      await expect(tab.getByTestId('balance-credits')).toHaveText('40');
      await expect(tab.getByTestId('stock-field-cell')).toHaveText('1');
    }
    await buy(second).click();
    await expect(second.getByTestId('stock-field-cell')).toHaveText('2');
    await page.reload();
    await expect(page.getByTestId('balance-credits')).toHaveText('20');
    await expect(page.getByTestId('stock-field-cell')).toHaveText('2');
  } finally {
    await second.close();
  }
});
