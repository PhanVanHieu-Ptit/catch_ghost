import { expect, test, type Page } from '@playwright/test';

async function open(page: Page, name: string) {
  await page.goto('/#lobby');
  await page.getByRole('combobox', { name: 'Ngôn ngữ', exact: true }).selectOption('en');
  await page.getByRole('textbox', { name: 'Investigator name' }).fill(name);
}
test('two browsers use private invite, ready indicators, frozen match roster, reload reconnect and graceful leave', async ({
  page,
  browser,
}, testInfo) => {
  const second = await browser.newPage();
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  second.on('pageerror', (error) => errors.push(error.message));
  try {
    await open(page, 'Lan');
    await page.getByRole('button', { name: 'Create room', exact: true }).click();
    const code = page.getByTestId('invite-code');
    await expect(code).toHaveText(/^[A-Z2-9]{8}$/);
    await open(second, 'Minh');
    await second
      .getByRole('textbox', { name: 'Invite code', exact: true })
      .fill((await code.textContent())!);
    await second
      .locator('form')
      .filter({ hasText: 'Invite code' })
      .getByRole('button', { name: 'Join room', exact: true })
      .click();
    await expect(page.locator('.multiplayer-roster')).toContainText('Minh');
    await second.getByRole('combobox', { name: 'Role', exact: true }).selectOption('researcher');
    await expect(page.locator('.multiplayer-roster')).toContainText('Researcher');
    await page
      .getByRole('checkbox', { name: 'Receive and send preset signals', exact: true })
      .click();
    await second
      .getByRole('checkbox', { name: 'Receive and send preset signals', exact: true })
      .click();
    await page.getByRole('button', { name: 'Prepare crew' }).click();
    await expect(second.getByRole('button', { name: 'Ready', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Start match', exact: true })).toBeDisabled();
    await page.getByRole('button', { name: 'Ready', exact: true }).click();
    await second.getByRole('button', { name: 'Ready', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Start match', exact: true })).toBeEnabled();
    await page.screenshot({ path: testInfo.outputPath('crew-ready.png'), fullPage: true });
    await page.getByRole('button', { name: 'Start match', exact: true }).click();
    await page.getByRole('button', { name: 'Map loaded', exact: true }).click();
    await second.getByRole('button', { name: 'Map loaded', exact: true }).click();
    await expect(page.getByRole('region', { name: 'Operations map', exact: true })).toBeVisible();
    const crew = page.getByRole('region', { name: 'Crew coordination', exact: true });
    const otherCrew = second.getByRole('region', { name: 'Crew coordination', exact: true });
    const communication = crew.getByRole('checkbox', {
      name: 'Send and receive preset communications',
      exact: true,
    });
    await communication.click();
    await expect(communication).not.toBeChecked();
    await expect(
      crew.getByRole('group', { name: 'Quick chat', exact: true }).getByRole('button').first(),
    ).toBeDisabled();
    await communication.click();
    await expect(communication).toBeChecked();
    await crew
      .getByRole('group', { name: 'Team pings', exact: true })
      .getByRole('button', { name: 'Danger', exact: true })
      .click();
    await expect(second.getByTestId('team-feed')).toContainText('Lan · Danger');
    await otherCrew
      .getByRole('group', { name: 'Quick chat', exact: true })
      .getByRole('button', { name: 'Follow me', exact: true })
      .click();
    await expect(page.getByTestId('team-feed')).toContainText('Minh · Follow me');
    await crew.getByRole('checkbox', { name: 'Mute signals Minh', exact: true }).click();
    await expect(page.getByTestId('team-feed')).not.toContainText('Minh · Follow me');
    await expect(
      crew.getByRole('checkbox', { name: 'Mute signals Minh', exact: true }),
    ).toBeChecked();
    await crew.getByRole('checkbox', { name: 'Mute signals Minh', exact: true }).click();
    await expect(page.getByTestId('team-feed')).toContainText('Minh · Follow me');
    await expect(page.getByTestId('team-status')).toContainText('Battery');
    await expect(page.getByTestId('network-debug')).toBeVisible();
    await expect(page.getByTestId('network-rtt')).toContainText('ms');
    const view = page.locator('.multiplayer-world');
    await view.focus();
    await page.keyboard.down('KeyD');
    await expect
      .poll(async () =>
        Number((await page.getByTestId('network-pose').textContent())!.split(',')[0]),
      )
      .toBeGreaterThan(0.5);
    await page.keyboard.up('KeyD');
    await expect
      .poll(async () => {
        const pose = await page.getByTestId('network-pose').textContent();
        return (await second.getByTestId('network-party-poses').textContent())!.includes(
          `Lan: ${pose}`,
        );
      })
      .toBe(true);
    // The stationary teammate remains within the authoritative 2.5 m reach.
    await second.getByRole('button', { name: 'Close door', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Open door', exact: true })).toBeVisible();
    await expect(page.locator('canvas')).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath('network-world.png'), fullPage: true });
    await second.reload();
    await expect(second.getByTestId('connection-status')).toHaveText('● Connected');
    await expect(second.getByTestId('invite-code')).toHaveText((await code.textContent())!);
    await expect(second.getByRole('region', { name: 'Operations map', exact: true })).toBeVisible();
    await expect(page.locator('.multiplayer-roster li')).toHaveCount(2);
    await second.getByRole('button', { name: 'Leave room', exact: true }).click();
    await second.getByRole('button', { name: 'Leave session', exact: true }).click();
    await expect(page.locator('.multiplayer-roster')).toContainText('Disconnected');
    await page.getByRole('button', { name: 'Leave room', exact: true }).click();
    await page.getByRole('button', { name: 'Leave session', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Create room', exact: true })).toBeVisible();
    expect(errors).toEqual([]);
  } finally {
    await second.close();
  }
});
test('public room browser refreshes, joins and removes a room after the last deliberate leave', async ({
  page,
  browser,
}) => {
  const second = await browser.newPage();
  try {
    await open(page, 'PublicHost');
    await page
      .getByRole('combobox', { name: 'Room visibility', exact: true })
      .selectOption('public');
    await page.getByRole('button', { name: 'Create room', exact: true }).click();
    await expect(page.getByTestId('invite-code')).toBeVisible();
    const discoverable = page.getByRole('checkbox', {
      name: 'Show my nickname in the public room list',
      exact: true,
    });
    await discoverable.click();
    await expect(discoverable).toBeChecked();
    await open(second, 'Visitor');
    const rooms = second.getByRole('region', { name: 'Public rooms', exact: true });
    await second.getByRole('button', { name: 'Refresh rooms' }).click();
    const entry = rooms.getByRole('listitem').filter({ hasText: 'PublicHost' });
    await expect(entry).toBeVisible();
    await entry.getByRole('button', { name: 'Join room' }).click();
    await expect(second.locator('.multiplayer-roster li')).toHaveCount(2);
    await page.getByRole('button', { name: 'Leave room', exact: true }).click();
    await page.getByRole('button', { name: 'Leave session', exact: true }).click();
    await expect(second.locator('.multiplayer-roster')).toContainText('Visitor · Host');
    await second.getByRole('button', { name: 'Leave room', exact: true }).click();
    await second.getByRole('button', { name: 'Leave session', exact: true }).click();
    await second.getByRole('button', { name: 'Refresh rooms' }).click();
    await expect(rooms).not.toContainText('PublicHost');
  } finally {
    await second.close();
  }
});
test.describe('mobile lobby', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
  test('prepares a solo room with touch, language switching and no horizontal overflow', async ({
    page,
  }, testInfo) => {
    await open(page, 'Solo');
    await page.getByRole('combobox', { name: 'Player capacity' }).selectOption('1');
    await page.getByRole('button', { name: 'Create room', exact: true }).tap();
    await expect(page.getByTestId('invite-code')).toBeVisible();
    const communication = page.getByRole('checkbox', {
      name: 'Receive and send preset signals',
      exact: true,
    });
    await communication.tap();
    await expect(communication).toBeChecked();
    const emitter = page.getByRole('checkbox', { name: 'Audio emitter', exact: true });
    await emitter.tap();
    await expect(emitter).not.toBeChecked();
    await emitter.tap();
    await expect(emitter).toBeChecked();
    await page.getByRole('combobox', { name: 'Role', exact: true }).selectOption('carrier');
    await page.getByRole('button', { name: 'Prepare crew' }).tap();
    await page.getByRole('button', { name: 'Ready', exact: true }).tap();
    await expect(page.getByRole('button', { name: 'Start match', exact: true })).toBeEnabled();
    await page.getByRole('combobox', { name: 'Language', exact: true }).selectOption('vi');
    await expect(page.getByRole('button', { name: 'Khởi hành', exact: true })).toBeEnabled();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await page.screenshot({ path: testInfo.outputPath('lobby-touch.png'), fullPage: true });
    await page.getByRole('button', { name: 'Khởi hành', exact: true }).tap();
    await page.getByRole('button', { name: 'Đã tải sơ đồ', exact: true }).tap();
    const crew = page.getByRole('region', { name: 'Phối hợp tổ điều tra', exact: true });
    await crew
      .getByRole('group', { name: 'Đánh dấu đội', exact: true })
      .getByRole('button', { name: 'Ở đây', exact: true })
      .tap();
    await expect(page.getByTestId('team-feed')).toContainText('Ở đây');
    await expect(
      crew.getByRole('button', { name: 'Cần giúp đỡ', exact: true }).first(),
    ).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await page.screenshot({ path: testInfo.outputPath('crew-touch.png'), fullPage: true });
    await page.getByRole('button', { name: 'Rời phòng', exact: true }).tap();
    await page.getByRole('button', { name: 'Rời phiên', exact: true }).tap();
  });
});
