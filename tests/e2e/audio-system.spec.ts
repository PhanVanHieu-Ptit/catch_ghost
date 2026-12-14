import { expect, test } from '@playwright/test';

test('audio stays lazy, opts in from a gesture, persists buses and cleans up on leaving a scene', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.addInitScript(() => {
    const contexts: AudioContext[] = [];
    Object.defineProperty(window, '__audioContexts', { value: contexts });
    window.AudioContext = new Proxy(AudioContext, {
      construct(target, args) {
        const context = Reflect.construct(target, args) as AudioContext;
        contexts.push(context);
        return context;
      },
    });
  });
  await page.goto('/#ghosts');
  const dock = page.getByRole('complementary', { name: 'Âm thanh', exact: true });
  await dock.locator(':scope > details > summary').click();
  await dock.getByText('Tài nguyên âm thanh', { exact: true }).click();
  await expect(page.getByTestId('audio-diagnostics')).toContainText('0 B');
  await page.getByRole('button', { name: 'Vào buồng kiểm định', exact: true }).click();
  await dock.getByRole('button', { name: 'Bật âm thanh', exact: true }).click();
  await expect(dock.getByRole('button', { name: 'Tắt âm thanh', exact: true })).toBeVisible();
  await expect(page.getByTestId('audio-diagnostics')).toContainText('5 / 5');
  await dock.getByRole('slider', { name: 'Nhạc nền', exact: true }).fill('0.17');
  await expect
    .poll(() =>
      page.evaluate(
        () => JSON.parse(localStorage.getItem('dh.interface.preferences.v1')!).audioVolumes.music,
      ),
    )
    .toBe(0.17);
  await dock.getByRole('button', { name: 'Tắt âm thanh', exact: true }).click();
  await expect(page.getByTestId('audio-diagnostics')).toContainText('0 / 5');
  await page.getByRole('button', { name: 'Đánh thức', exact: true }).click();
  await expect(
    page
      .getByTestId('audio-signal')
      .filter({ hasText: /Linh thể phát hiện dấu vết|Chuẩn bị đánh/ }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Trở về trạm', exact: true }).click();
  await expect(page.getByTestId('audio-diagnostics')).toContainText('0 B');
  await expect(page.getByTestId('audio-signal')).toHaveCount(0);
  await expect
    .poll(() =>
      page.evaluate(() =>
        (window as unknown as { __audioContexts: AudioContext[] }).__audioContexts.every(
          (ctx) => ctx.state === 'closed',
        ),
      ),
    )
    .toBe(true);
  expect(errors).toEqual([]);
});

test('blocked autoplay still gives localized visual signals with subtitles disabled', async ({
  page,
}) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      'dh.interface.preferences.v1',
      JSON.stringify({
        locale: 'en',
        captions: false,
        reducedMotion: true,
        audioVolumes: { master: 0 },
      }),
    );
    // A browser denying autoplay keeps the context suspended, even during the retry gesture.
    Object.defineProperty(AudioContext.prototype, 'state', {
      configurable: true,
      get: () => 'suspended',
    });
    AudioContext.prototype.resume = () =>
      Promise.reject(new DOMException('blocked', 'NotAllowedError'));
  });
  await page.goto('/#ghosts');
  await page.getByRole('button', { name: 'Enter test chamber', exact: true }).click();
  const dock = page.getByRole('complementary', { name: 'Audio', exact: true });
  await dock.locator(':scope > details > summary').click();
  await dock.getByRole('button', { name: 'Enable sound', exact: true }).click();
  await expect(
    dock.getByText('The browser has not allowed audio. Press Enable sound to retry.', {
      exact: true,
    }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Awaken', exact: true }).click();
  const signal = page
    .getByTestId('audio-signal')
    .filter({ hasText: /Spirit investigating|Attack incoming/ });
  await expect(signal).toBeVisible();
  await expect(signal.locator('span')).toHaveCount(0);
});
