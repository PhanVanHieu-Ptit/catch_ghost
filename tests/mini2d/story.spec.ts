import { test, expect, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
// Representative local-save fixtures; progression rules are tested independently in core.
const fixture = JSON.parse(
  readFileSync(
    new URL('../../docs/design/config/mini2d-story.default.json', import.meta.url),
    'utf8',
  ),
) as {
  chapters: {
    id: string;
    clues: { id: string }[];
    radio: { id: string }[];
    choices: { id: string }[];
  }[];
};
const key = 'da-hanh:mini2d-story:v1';
function completedFiles(n: number) {
  const chapters = fixture.chapters.slice(0, n);
  return {
    version: 1,
    completed: chapters.map((c) => c.id),
    clues: chapters.flatMap((c) => c.clues.map((x) => x.id)),
    radio: chapters.flatMap((c) => c.radio.map((x) => x.id)),
    choices: Object.fromEntries(chapters.map((c) => [c.id, c.choices[0]!.id])),
  };
}
async function position(page: Page) {
  const [x, y] = (await page.getByTestId('mini2d-run').getAttribute('data-position'))!
    .split(',')
    .map(Number);
  return { x: x!, y: y! };
}
async function go(page: Page, x: number, y: number) {
  const box = (await page.locator('canvas').boundingBox())!,
    s = Math.min(box.width / 1600, box.height / 1000);
  await page.keyboard.down('Shift');
  await page.mouse.click(
    box.x + box.width / 2 + (x - 800) * s,
    box.y + box.height / 2 + (y - 500) * s,
  );
  await expect
    .poll(
      async () => {
        const p = await position(page);
        const stamina = Number(await page.locator('.mini-profile meter').getAttribute('value'));
        const danger = await page.locator('.mini-danger.is-alert').count();
        if (danger || stamina > 65) await page.keyboard.down('Shift');
        else await page.keyboard.up('Shift');
        return Math.hypot(p.x - x, p.y - y);
      },
      { timeout: 20000, intervals: [100] },
    )
    .toBeLessThan(15);
  await page.keyboard.up('Shift');
}
test('restores sequential files, protects locked stories and reads the localized archive', async ({
  page,
}, info) => {
  const progress = completedFiles(1);
  await page.addInitScript(
    ({ key, progress }) => localStorage.setItem(key, JSON.stringify(progress)),
    { key, progress },
  );
  await page.goto('/');
  await expect(page.locator('.mini-eyebrow').first()).toContainText('Vé khứ hồi');
  await page.getByText('Hồ sơ điều tra · 1/6', { exact: true }).click();
  await expect(page.getByRole('button', { name: /03 Bữa trà/ })).toBeDisabled();
  await expect(page.getByRole('button', { name: /02 Vé khứ hồi/ })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await page.getByRole('button', { name: 'Nhật ký', exact: true }).click();
  const journal = page.getByRole('dialog', { name: 'Nhật ký', exact: true });
  await expect(journal.getByTestId('story-clue')).toHaveCount(3);
  await expect(journal.getByText('Vết mòn không ở chỗ gõ', { exact: true })).toHaveCount(0);
  await page.screenshot({ path: info.outputPath('mini2d-story-journal.png'), fullPage: true });
  await page.getByRole('button', { name: 'Đóng nhật ký', exact: true }).first().click();
  await page.locator('.mini-intro-header').getByRole('combobox').selectOption('en');
  await expect(page.locator('.mini-eyebrow').first()).toContainText(
    'A return ticket for the absent',
  );
  await page.getByRole('button', { name: 'Journal', exact: true }).click();
  await page.getByText('The first signal · 3/3', { exact: true }).click();
  await expect(
    page.getByRole('heading', { name: 'A ticket without a destination', exact: true }),
  ).toBeVisible();
});
test('completes the final playable shift and chooses the home and sealed endings', async ({
  page,
}, info) => {
  test.setTimeout(100000);
  const progress = completedFiles(5);
  await page.addInitScript(
    ({ key, progress }) => {
      if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(progress));
    },
    { key, progress },
  );
  await page.goto('/');
  await expect(page.locator('.mini-eyebrow').first()).toContainText('Ca trực có người trở về');
  await page.getByRole('button', { name: 'Nhận ca', exact: true }).click();
  await expect(page.getByTestId('mini2d-run')).toHaveAttribute('data-state', 'playing', {
    timeout: 30000,
  });
  await expect(page.getByTestId('mini2d-required')).toContainText('Chuông lệch');
  await page.keyboard.press('u');
  await expect(page.getByTestId('mini2d-run')).toHaveAttribute('data-light', 'false');
  for (const [x, y] of [
    [795, 575],
    [378, 615],
    [418, 320],
  ]) {
    await go(page, x!, y!);
    await page.keyboard.press('e');
  }
  await expect(page.getByTestId('mini2d-clues')).toHaveText('3/3');
  await go(page, 800, 300);
  await page.keyboard.press('e');
  await expect(page.getByTestId('mini2d-operation')).toHaveAttribute('data-phase', 'linking');
  // React to a real interrupted signal; retry while damage grace provides an opening.
  await expect
    .poll(
      async () => {
        const operation = page.getByTestId('mini2d-operation');
        const phase = await operation.getAttribute('data-phase');
        if (phase === 'search') await page.keyboard.press('e');
        return phase;
      },
      { timeout: 10000, intervals: [100] },
    )
    .toBe('escape');
  await expect(page.getByTestId('mini2d-escape-timer')).toBeVisible();
  await page.screenshot({ path: info.outputPath('mini2d-escape.png'), fullPage: true });
  await go(page, 250, 890);
  await page.keyboard.press('e');
  await expect(page.getByTestId('mini2d-results')).toHaveAttribute('data-outcome', 'success', {
    timeout: 10000,
  });
  await page.getByRole('button', { name: 'Giữ đường dây, để Miên tự đáp ca', exact: true }).click();
  await expect(page.getByTestId('mini2d-finale')).toHaveAttribute('data-ending', 'home');
  await page.screenshot({ path: info.outputPath('mini2d-story-ending.png'), fullPage: true });
  await page
    .getByRole('button', { name: 'Niêm phong đường dây sau khi đưa người về', exact: true })
    .click();
  await expect(page.getByTestId('mini2d-finale')).toHaveAttribute('data-ending', 'sealed');
  await page.reload();
  await page.getByRole('button', { name: 'Nhật ký', exact: true }).click();
  await expect(page.getByTestId('story-clue')).toHaveCount(18);
  await expect(
    page.getByRole('heading', { name: 'Hẹn một chuyến bình thường', exact: true }),
  ).toBeVisible();
});
test('pauses the live run for the journal and keeps it paused until resumed', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Nhận ca', exact: true }).click();
  await expect(page.getByTestId('mini2d-run')).toHaveAttribute('data-state', 'playing', {
    timeout: 30000,
  });
  await page.getByRole('button', { name: 'Nhật ký', exact: true }).click();
  await expect(page.getByTestId('mini2d-run')).toHaveAttribute('data-state', 'paused');
  const clock = await page.getByTestId('mini2d-timer').textContent();
  await page.waitForTimeout(300);
  expect(await page.getByTestId('mini2d-timer').textContent()).toBe(clock);
  await page.getByRole('button', { name: 'Đóng nhật ký', exact: true }).first().click();
  await page.getByRole('button', { name: 'Tiếp tục ca', exact: true }).click();
  await expect(page.getByTestId('mini2d-run')).toHaveAttribute('data-state', 'playing');
});
