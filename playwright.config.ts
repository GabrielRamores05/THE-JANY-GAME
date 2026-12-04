import { defineConfig } from '@playwright/test';

/** E2E runs in the locally installed Google Chrome (the presentation browser) against an isolated server. */
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 180_000,
  expect: { timeout: 15_000 },
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: 'http://127.0.0.1:4299',
    channel: 'chrome',
    viewport: { width: 1366, height: 768 },
    screenshot: 'only-on-failure',
  },
  webServer: {
    command: 'node scripts/e2e-server.mjs',
    url: 'http://127.0.0.1:4299/api/v1/health',
    reuseExistingServer: false,
    timeout: 60_000,
  },
});
