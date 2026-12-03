import { defineConfig } from '@playwright/test';

// 本番の Supabase につないだ実アプリ（app/）を2つのブラウザで動かす確認。
// 先に npm run build（.env.production の設定で app/ を作る）を済ませておく。
// 実行：npm run online:live-e2e
const WEB = 4176;

export default defineConfig({
  testDir: 'tests/e2e-live',
  timeout: 240_000,
  expect: { timeout: 20_000 },
  workers: 1,
  reporter: [['list']],
  use: { baseURL: `http://localhost:${WEB}/`, trace: 'retain-on-failure', locale: 'ja-JP' },
  webServer: {
    command: `npx vite preview --outDir app --port ${WEB} --strictPort`,
    url: `http://localhost:${WEB}/`,
    reuseExistingServer: false,
    timeout: 60_000,
  },
});
