import { expect, test } from '@playwright/test';

for (const diagnostics of [false, true]) {
  test(`Web Lite starts with metrics URLs blocked and diagnostics ${diagnostics ? 'on' : 'off'}`, async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text());
    });
    // Reproduce ERR_BLOCKED_BY_CLIENT from browser content filters in dev mode.
    await page.route(/\/metrics(?:[.-][^/?]*)?(?:\?.*)?$/i, (route) =>
      route.abort('blockedbyclient'),
    );
    await page.goto(diagnostics ? '/?perf' : '/');
    await expect(page.getByRole('heading', { name: 'DẠ HÀNH', exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Chuẩn bị ca trực' })).toBeVisible();
    await page.getByRole('button', { name: 'Bắt đầu lượt', exact: true }).click();
    await expect(page.getByTestId('lite-run')).toHaveAttribute('data-phase', 'Exploring', {
      timeout: 30000,
    });
    await expect(page.locator('canvas')).toBeVisible();
    await expect(page.getByTestId('lite-run')).toHaveAttribute('data-session-state', 'PLAYING');
    if (diagnostics) {
      await page.waitForFunction(() => {
        const probe = (
          globalThis as unknown as {
            __DA_HANH_PERF__?: { snapshot(): { series: { drawCalls?: { samples: number } } } };
          }
        ).__DA_HANH_PERF__;
        return (probe?.snapshot().series.drawCalls?.samples ?? 0) > 5;
      });
    } else {
      expect(await page.evaluate(() => '__DA_HANH_PERF__' in globalThis)).toBe(false);
    }
    expect(errors).toEqual([]);
  });
}
