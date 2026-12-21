// E2E：本物と同じ SQL を入れた PostgreSQL ＋ PostgREST ＋ テスト用の認証・ストレージ（scripts/devstack.mjs）に、
// テスト用ビルド（.env.e2e の接続先）を つないで 確かめる。
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 90000,
  retries: 0,
  workers: 2,
  use: { baseURL: 'http://localhost:4191/', trace: 'off' },
  webServer: [
    { command: 'node scripts/devstack.mjs', port: 54321, reuseExistingServer: true, timeout: 120000 },
    {
      command: 'npx vite build --mode e2e --outDir .e2e-dist --emptyOutDir && npx vite preview --outDir .e2e-dist --port 4191 --strictPort',
      url: 'http://localhost:4191/',
      reuseExistingServer: false,
      timeout: 120000,
    },
    // 接続先を 入れていない ビルド（「この端末だけ」から はじめて、あとで つなぐ 流れを 確かめる）
    {
      command: 'npx vite build --mode e2elocal --outDir .e2e-local --emptyOutDir && npx vite preview --outDir .e2e-local --port 4192 --strictPort',
      url: 'http://localhost:4192/',
      reuseExistingServer: false,
      timeout: 120000,
    },
  ],
  projects: [
    { name: 'pc', use: { browserName: 'chromium', viewport: { width: 1280, height: 860 } } },
    { name: 'iphone', use: { ...devices['iPhone 13'], browserName: 'chromium' } },
  ],
});
