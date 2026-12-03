import { defineConfig, devices } from '@playwright/test';

// オンライン対戦の自動テスト。
// ローカル疑似サーバー（本番と同じサーバー処理・同じ SQL を PGlite で実行）と、
// それにつなぐ設定でビルドしたゲーム（dist-online）を起動し、独立した2つのブラウザで対戦する。
// 実行：npm run test:online
const EMU = 54399;
const WEB = 4175;

export default defineConfig({
  testDir: 'tests/e2e-online',
  timeout: 180_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 2,
  reporter: [['list']],
  use: { baseURL: `http://localhost:${WEB}/`, trace: 'retain-on-failure', locale: 'ja-JP' },
  webServer: [
    {
      command: 'node .online-dev/emulator.mjs',
      url: `http://localhost:${EMU}/health`,
      env: { WDB_EMULATOR_TEST: '1', WDB_EMULATOR_PORT: String(EMU) },
      reuseExistingServer: false,
      timeout: 60_000,
    },
    {
      command: `npx vite preview --outDir dist-online --port ${WEB} --strictPort`,
      url: `http://localhost:${WEB}/`,
      reuseExistingServer: false,
      timeout: 60_000,
    },
  ],
  projects: [
    // ホストはスマホ、ゲストは PC（異なる端末の組み合わせ）
    { name: 'phone-vs-pc', use: { ...devices['Pixel 7'], browserName: 'chromium' } },
  ],
});
