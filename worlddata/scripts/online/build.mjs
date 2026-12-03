// オンライン対戦のサーバー側をビルドする。
//   1. supabase/functions/wdb-online/core.js … Edge Function に同梱するゲーム処理（既存のゲームエンジンを含む）
//   2. .online-dev/emulator.mjs            … ローカル疑似サーバー（自動テスト・開発用。コミットしない）
import { build } from 'esbuild';

const banner = '// 自動生成ファイル（npm run online:build）。直接編集しないでください。元: src/online/server/core.ts\n';

await build({
  entryPoints: ['src/online/server/edge-entry.ts'],
  bundle: true,
  format: 'esm',
  platform: 'neutral',
  target: 'es2022',
  outfile: 'supabase/functions/wdb-online/core.js',
  banner: { js: banner },
  legalComments: 'none',
  logLevel: 'warning',
});

await build({
  entryPoints: ['online-dev/emulator.ts'],
  bundle: true,
  format: 'esm',
  platform: 'node',
  target: 'node20',
  outfile: '.online-dev/emulator.mjs',
  external: ['@electric-sql/pglite'],
  logLevel: 'warning',
});

await build({
  entryPoints: ['online-dev/pg-socket.ts'],
  bundle: true,
  format: 'esm',
  platform: 'node',
  target: 'node20',
  outfile: '.online-dev/pg-socket.mjs',
  external: ['@electric-sql/pglite', '@electric-sql/pglite-socket'],
  logLevel: 'warning',
});

console.log('online:build 完了');
