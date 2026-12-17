import { defineConfig } from '@playwright/test';

// Uses the locally installed Google Chrome (channel) so no browser download is needed.
export default defineConfig({
  testDir: 'e2e',
  use: { baseURL: process.env['BASE_URL'] ?? 'http://localhost:4300', channel: 'chrome', headless: true },
  webServer: process.env['BASE_URL'] ? undefined : { command: 'npx ng serve --port 4300', url: 'http://localhost:4300', reuseExistingServer: true, timeout: 120_000 },
});
