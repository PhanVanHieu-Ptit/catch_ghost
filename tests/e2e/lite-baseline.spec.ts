import { expect, test } from '@playwright/test';

for (const seed of ['sprint-01-a', 'sprint-01-b', 'sprint-01-c'])
  for (const kit of ['carrier', 'quiet'])
    test(`starts a real world for baseline ${seed}/${kit} and closes it cleanly`, async ({
      page,
    }) => {
      const errors: string[] = [];
      page.on('pageerror', (error) => errors.push(error.message));
      // A solo run must work with the backend unavailable.
      await page.route('**/health', (route) => route.abort());
      await page.goto('/#lite');
      await page.getByRole('textbox', { name: 'Mã ca trực', exact: true }).fill(seed);
      await page.locator(`input[value="${kit}"]`).check();
      await page.getByRole('button', { name: 'Bắt đầu lượt', exact: true }).click();
      const run = page.getByTestId('lite-run');
      await expect(run).toHaveAttribute('data-session-state', 'PLAYING');
      await expect(page.getByTestId('lite-health')).toHaveText('100');
      await expect(page.getByTestId('lite-value')).toHaveText('0 / 70');
      const position = (await run.getAttribute('data-position'))!.split(',').map(Number);
      await page.locator('canvas').focus();
      await page.keyboard.down('w');
      try {
        await expect
          .poll(async () => {
            const current = (await run.getAttribute('data-position'))!.split(',').map(Number);
            return Math.hypot(current[0]! - position[0]!, current[2]! - position[2]!);
          })
          .toBeGreaterThan(0.1);
      } finally {
        await page.keyboard.up('w');
      }
      await page.getByRole('button', { name: 'Kết thúc lượt này', exact: true }).click();
      await page.getByRole('button', { name: 'Bỏ ca trực', exact: true }).click();
      await expect(page.locator('.lite-results')).toHaveAttribute('data-outcome', 'Abandoned');
      await expect(page.getByText(seed, { exact: true })).toBeVisible();
      await expect(page.getByTestId('lite-result-value')).toHaveText('0 / 70');
      await expect(page.locator('canvas')).toHaveCount(0);
      expect(errors).toEqual([]);
    });
