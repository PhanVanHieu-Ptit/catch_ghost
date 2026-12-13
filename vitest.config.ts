import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: [
      'packages/*/src/**/*.test.ts',
      'apps/*/src/**/*.test.ts',
      'tests/network/**/*.test.ts',
      'tests/content/**/*.test.ts',
    ],
    clearMocks: true,
    restoreMocks: true,
    testTimeout: 10_000,
  },
});
