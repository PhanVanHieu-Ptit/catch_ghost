import { defineConfig, devices } from '@playwright/test';

const serverPort = process.env.PLAYWRIGHT_SERVER_PORT ?? '2567';
const clientPort = process.env.PLAYWRIGHT_CLIENT_PORT ?? '4173';
for (const port of [serverPort, clientPort]) {
  if (!/^\d{1,5}$/.test(port) || Number(port) < 1 || Number(port) > 65535)
    throw new Error('Playwright ports must be integers between 1 and 65535.');
}

export default defineConfig({
  testDir: './tests/e2e',
  outputDir: 'test-results/full',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: { baseURL: `http://127.0.0.1:${clientPort}`, trace: 'retain-on-failure' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      command: 'pnpm --filter @da-hanh/server start',
      url: `http://127.0.0.1:${serverPort}/health`,
      reuseExistingServer: false,
      env: {
        HOST: '127.0.0.1',
        PORT: serverPort,
        NODE_ENV: 'test',
        ALLOWED_ORIGINS: `http://127.0.0.1:${clientPort}`,
        ...(process.env.ECONOMY_E2E_DATABASE_URL
          ? { DATABASE_URL: process.env.ECONOMY_E2E_DATABASE_URL }
          : {}),
      },
    },
    {
      command: `pnpm --filter @da-hanh/client preview --port ${clientPort} --strictPort`,
      url: `http://127.0.0.1:${clientPort}`,
      reuseExistingServer: false,
    },
  ],
});
