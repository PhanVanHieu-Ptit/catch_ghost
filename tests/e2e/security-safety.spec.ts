import { expect, test, type Page } from '@playwright/test';

async function lobby(page: Page, name: string) {
  await page.goto('/#lobby');
  await page.getByRole('combobox', { name: 'Ngôn ngữ', exact: true }).selectOption('en');
  await page.getByRole('textbox', { name: 'Investigator name' }).fill(name);
}
test('guest safety controls default off, hide reports from peers and enforce lobby moderation', async ({
  page,
  browser,
}) => {
  const peer = await browser.newPage();
  try {
    await lobby(page, 'Lan');
    await page.getByRole('button', { name: 'Create room', exact: true }).click();
    const code = await page.getByTestId('invite-code').textContent();
    await lobby(peer, 'Minh');
    await peer.getByRole('textbox', { name: 'Invite code', exact: true }).fill(code!);
    await peer
      .locator('form')
      .filter({ hasText: 'Invite code' })
      .getByRole('button', { name: 'Join room', exact: true })
      .click();
    const safety = page.getByRole('region', { name: 'Safety & privacy', exact: true });
    const other = peer.getByRole('region', { name: 'Safety & privacy', exact: true });
    await expect(
      safety.getByRole('checkbox', { name: 'Receive and send preset signals', exact: true }),
    ).not.toBeChecked();
    await expect(
      safety.getByRole('checkbox', {
        name: 'Show my nickname in the public room list',
        exact: true,
      }),
    ).not.toBeChecked();
    await other.getByRole('button', { name: 'Report Lan', exact: true }).click();
    await expect(safety).toContainText('Lan · Griefing');
    await expect(other.getByRole('heading', { name: 'Room reports', exact: true })).toHaveCount(0);
    await safety.getByRole('checkbox', { name: 'Block Minh', exact: true }).click();
    await expect(safety.getByRole('checkbox', { name: 'Block Minh', exact: true })).toBeChecked();
    await safety
      .getByRole('button', { name: 'Clear this guest session’s block list', exact: true })
      .click();
    await expect(
      safety.getByRole('checkbox', { name: 'Block Minh', exact: true }),
    ).not.toBeChecked();
    await safety.getByRole('button', { name: 'Remove from room Minh', exact: true }).click();
    await expect(page.locator('.multiplayer-roster li')).toHaveCount(1);
    await expect(peer.getByTestId('connection-status')).toContainText('Disconnected');
  } finally {
    await peer.close();
  }
});

test('deletes an online guest account only after explicit confirmation and preserves solo data', async ({
  page,
}) => {
  test.skip(!process.env.ECONOMY_E2E_DATABASE_URL, 'Requires the isolated PostgreSQL fixture');
  await page.goto('/#economy');
  await page.getByRole('combobox', { name: 'Language', exact: true }).selectOption('en');
  await expect(page.getByTestId('balance-credits')).toHaveText('60');
  await page.getByRole('button', { name: 'Online account', exact: true }).click();
  await page.getByRole('button', { name: 'Connect account', exact: true }).click();
  const deletion = page.getByRole('region', { name: 'Delete online guest account', exact: true });
  const button = deletion.getByRole('button', { name: 'Delete online guest account', exact: true });
  await expect(button).toBeDisabled();
  await expect(page.getByTestId('balance-credits')).toHaveText('60');
  await deletion.getByRole('textbox', { name: 'Type DELETE', exact: true }).fill('DELETE');
  await expect(button).toBeEnabled();
  await button.click();
  await expect(deletion.getByRole('status')).toContainText(
    'Guest account and browser credential deleted',
  );
  expect(await page.evaluate(() => localStorage.getItem('da-hanh.account-token'))).toBeNull();
  await page.getByRole('button', { name: 'Solo progression', exact: true }).click();
  await expect(page.getByTestId('balance-credits')).toHaveText('60');
});
