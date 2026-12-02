import { defineConfig, devices } from '@playwright/test';

// ビルド済みの dist を vite preview で配信してテストする（本番と同じ構成）
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 90_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  reporter: [['list']],
  use: { baseURL: 'http://localhost:4173/', trace: 'off', locale: 'ja-JP' },
  webServer: { command: 'npx vite preview --port 4173 --strictPort', url: 'http://localhost:4173/', reuseExistingServer: true, timeout: 60_000 },
  projects: [
    { name: 'phone-portrait', use: { ...devices['Pixel 7'], browserName: 'chromium' } },
    { name: 'phone-landscape', use: { ...devices['Pixel 7 landscape'], browserName: 'chromium' } },
    { name: 'tablet', use: { viewport: { width: 820, height: 1180 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2, browserName: 'chromium' } },
    { name: 'pc', use: { viewport: { width: 1366, height: 900 }, browserName: 'chromium' } },
  ],
});
