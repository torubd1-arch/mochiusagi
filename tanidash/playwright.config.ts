import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 90000,
  retries: 0,
  workers: 2,
  use: { baseURL: 'http://localhost:4180/', trace: 'off' },
  webServer: { command: 'npm run preview', url: 'http://localhost:4180/', reuseExistingServer: true, timeout: 60000 },
  projects: [
    { name: 'ipad-landscape', use: { ...devices['iPad (gen 7) landscape'], browserName: 'chromium' } },
    { name: 'ipad-portrait', use: { ...devices['iPad (gen 7)'], browserName: 'chromium' } },
  ],
});
