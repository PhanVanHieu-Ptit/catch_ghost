import { expect, test } from '@playwright/test';
test('keyboard equips, uses, binds, drops and picks up the same device; state survives navigation', async ({
  page,
}) => {
  await page.goto('/#inventory');
  const backpack = page.getByRole('region', { name: 'Ba lô', exact: true });
  const equipment = page.getByRole('region', { name: 'Trang bị', exact: true });
  const details = page.getByRole('complementary', { name: 'Chi tiết vật phẩm' });
  await backpack.getByRole('button', { name: '1: Đèn pha cộng hưởng', exact: true }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(
    backpack.getByRole('button', { name: '2: Máy quét dị thường', exact: true }),
  ).toBeFocused();
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('Enter');
  await details.getByRole('button', { name: 'Trang bị vật phẩm', exact: true }).press('Enter');
  await expect(
    equipment.getByRole('button', { name: 'Gắn người: Đèn pha cộng hưởng' }),
  ).toBeVisible();
  await details.getByRole('button', { name: 'Sử dụng', exact: true }).press('Enter');
  await expect(
    equipment.getByRole('button', { name: 'Gắn người: Đèn pha cộng hưởng' }),
  ).toContainText('Đang hoạt động');
  await details.getByRole('button', { name: 'Tắt / thu hồi' }).click();
  await page
    .getByRole('region', { name: 'Ô nhanh', exact: true })
    .getByRole('button', { name: '1: Trống' })
    .click();
  await details.getByRole('button', { name: 'Bỏ chọn', exact: true }).click();
  await page.keyboard.press('1');
  await expect(details.getByRole('heading', { name: 'Đèn pha cộng hưởng' })).toBeVisible();
  await details.getByRole('button', { name: 'Thả xuống đất' }).click();
  await expect(
    page
      .getByRole('region', { name: 'Vật phẩm dưới đất', exact: true })
      .getByRole('button', { name: /Đèn pha cộng hưởng/ }),
  ).toBeVisible();
  await expect(
    page
      .getByRole('region', { name: 'Ô nhanh', exact: true })
      .getByRole('button', { name: '1: Trống' }),
  ).toBeVisible();
  await details.getByRole('button', { name: 'Nhặt vào ba lô' }).click();
  await expect(
    backpack.getByRole('button', { name: '1: Đèn pha cộng hưởng', exact: true }),
  ).toBeVisible();
  await details.getByRole('button', { name: 'Trang bị vật phẩm', exact: true }).click();
  await page.getByRole('button', { name: 'Hồ sơ nhiệm vụ', exact: true }).click();
  await page.getByRole('button', { name: 'Trang thiết bị', exact: true }).click();
  await expect(
    equipment.getByRole('button', { name: 'Gắn người: Đèn pha cộng hưởng' }),
  ).toBeVisible();
});
test('desktop drag and drop equips; stack splitting, merging and cross-character transfers are validated', async ({
  page,
}) => {
  await page.goto('/#inventory');
  const backpack = page.getByRole('region', { name: 'Ba lô', exact: true });
  const details = page.getByRole('complementary', { name: 'Chi tiết vật phẩm' });
  await backpack
    .getByRole('button', { name: '1: Đèn pha cộng hưởng', exact: true })
    .dragTo(page.getByRole('button', { name: 'Gắn người: Trống', exact: true }));
  await expect(
    page.getByRole('button', { name: 'Gắn người: Đèn pha cộng hưởng', exact: true }),
  ).toBeVisible();
  await backpack.getByRole('button', { name: '8: Pin dự phòng', exact: true }).click();
  await details.getByRole('spinbutton', { name: 'Số lượng chuyển' }).fill('2');
  await backpack.getByRole('button', { name: '9: Trống', exact: true }).click();
  await expect(
    backpack.getByRole('button', { name: '8: Pin dự phòng', exact: true }),
  ).toContainText('×2');
  await expect(
    backpack.getByRole('button', { name: '9: Pin dự phòng', exact: true }),
  ).toContainText('×2');
  await details.getByRole('button', { name: 'Bỏ chọn', exact: true }).click();
  await backpack.getByRole('button', { name: '9: Pin dự phòng', exact: true }).click();
  await backpack.getByRole('button', { name: '8: Pin dự phòng', exact: true }).click();
  await expect(
    backpack.getByRole('button', { name: '8: Pin dự phòng', exact: true }),
  ).toContainText('×4');
  await backpack.getByRole('button', { name: '2: Máy quét dị thường', exact: true }).click();
  await page
    .getByRole('region', { name: 'Chuyển cho nhân vật', exact: true })
    .getByRole('button', { name: '9: Trống', exact: true })
    .click();
  await expect(backpack.getByRole('button', { name: '2: Trống', exact: true })).toBeVisible();
  await expect(details).toContainText('investigator-1');
  await page
    .getByRole('combobox', { name: 'Nhân vật điều khiển', exact: true })
    .selectOption('investigator-2');
  await backpack.getByRole('button', { name: '9: Máy quét dị thường', exact: true }).click();
  await expect(details).toContainText('investigator-1');
  await page.getByRole('combobox', { name: 'Ngôn ngữ', exact: true }).selectOption('en');
  await expect(page.getByRole('heading', { name: 'Backpack', exact: true })).toBeVisible();
});
test.describe('touch inventory', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
  test('tap selection and destination equips and transfers without overflow', async ({
    page,
  }, testInfo) => {
    await page.goto('/#inventory');
    const backpack = page.getByRole('region', { name: 'Ba lô', exact: true });
    await backpack.getByRole('button', { name: '1: Đèn pha cộng hưởng', exact: true }).tap();
    await page.getByRole('button', { name: 'Gắn người: Trống', exact: true }).tap();
    await expect(
      page.getByRole('button', { name: 'Gắn người: Đèn pha cộng hưởng', exact: true }),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Bỏ chọn', exact: true }).tap();
    await backpack.getByRole('button', { name: '2: Máy quét dị thường', exact: true }).tap();
    await page
      .getByRole('region', { name: 'Chuyển cho nhân vật', exact: true })
      .getByRole('button', { name: '9: Trống', exact: true })
      .tap();
    await expect(backpack.getByRole('button', { name: '2: Trống', exact: true })).toBeVisible();
    const source = backpack.getByRole('button', { name: '8: Pin dự phòng', exact: true });
    const destination = backpack.getByRole('button', { name: '10: Trống', exact: true });
    await source.scrollIntoViewIfNeeded();
    await destination.scrollIntoViewIfNeeded();
    const handle = await source.locator('.inventory-handle').boundingBox();
    const target = await destination.boundingBox();
    if (!handle || !target) throw new Error('Missing touch drag bounds');
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x: handle.x + handle.width / 2, y: handle.y + handle.height / 2, id: 1 }],
    });
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x: target.x + target.width / 2, y: target.y + target.height / 2, id: 1 }],
    });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await expect(
      backpack.getByRole('button', { name: '10: Pin dự phòng', exact: true }),
    ).toContainText('×4');
    await expect(backpack.getByRole('button', { name: '8: Trống', exact: true })).toBeVisible();
    await cdp.detach();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await page.screenshot({ path: testInfo.outputPath('inventory-touch.png'), fullPage: true });
  });
});
test('two browser clients transfer with server custody and clear references on disconnect', async ({
  page,
  browser,
}) => {
  const second = await browser.newPage();
  try {
    await page.goto('/#inventory');
    await page.getByRole('button', { name: 'Tạo phòng server', exact: true }).click();
    const room = page.getByRole('status', { name: 'Mã phòng', exact: true });
    await expect(room).toBeVisible();
    const roomId = await room.textContent();
    await second.goto('/#inventory');
    await second.getByRole('textbox', { name: 'Mã phòng', exact: true }).fill(roomId!);
    await second.getByRole('button', { name: 'Vào phòng', exact: true }).click();
    await expect(
      page.getByRole('region', { name: 'Chuyển cho nhân vật', exact: true }),
    ).toBeVisible();
    const backpack = page.getByRole('region', { name: 'Ba lô', exact: true });
    await backpack.getByRole('button', { name: '2: Máy quét dị thường', exact: true }).click();
    await expect(page.locator('.inventory-feedback')).toHaveText('Giao dịch đã hoàn tất.');
    await page
      .getByRole('region', { name: 'Chuyển cho nhân vật', exact: true })
      .getByRole('button', { name: '9: Trống', exact: true })
      .click();
    await expect(
      second
        .getByRole('region', { name: 'Ba lô', exact: true })
        .getByRole('button', { name: '9: Máy quét dị thường', exact: true }),
    ).toBeVisible();
    await second.close();
    await expect(
      page
        .getByRole('region', { name: 'Vật phẩm dưới đất', exact: true })
        .getByRole('button', { name: 'Vật phẩm dưới đất: Máy quét dị thường', exact: true }),
    ).toHaveCount(2);
  } finally {
    if (!second.isClosed()) await second.close();
  }
});
