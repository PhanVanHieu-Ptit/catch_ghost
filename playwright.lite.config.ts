import { defineConfig } from '@playwright/test';
import fullConfig from './playwright.config.js';

const port = process.env.PLAYWRIGHT_LITE_PORT ?? '4283';
if (!/^\d{1,5}$/.test(port) || Number(port) < 1 || Number(port) > 65535)
  throw new Error('PLAYWRIGHT_LITE_PORT must be an integer between 1 and 65535.');
const baseURL = `http://127.0.0.1:${port}`;

export default defineConfig({
  ...fullConfig,
  metadata: { ...fullConfig.metadata, solo: true },
  testDir: './tests',
  testMatch: ['**/e2e/lite-game.spec.ts', '**/e2e/lite-baseline.spec.ts', '**/lite/*.spec.ts'],
  // Station navigation belongs to the full/dev build; every gameplay test is reused.
  grepInvert: /can visit the station and return through browser history/,
  outputDir: 'test-results/lite',
  use: { ...fullConfig.use, baseURL },
  // Serve only static production files. No Colyseus, database or Redis process.
  webServer: {
    command: `pnpm preview:lite --port ${port} --strictPort`,
    url: baseURL,
    reuseExistingServer: false,
  },
});
