// Edge Function の DB 部分を Deno で確かめる（npm run online:smoke）。
// PGlite をソケットで公開 → Deno で postgres.js から接続して対戦を1回通す → 後片付け。
import { spawn } from 'node:child_process';

const pg = spawn(process.execPath, ['.online-dev/pg-socket.mjs'], { stdio: ['ignore', 'pipe', 'inherit'] });
await new Promise((ok, ng) => {
  pg.stdout.on('data', (d) => { if (String(d).includes('[wdb-pg]')) ok(); });
  pg.on('exit', (c) => ng(new Error(`pg-socket が終了しました (${c})`)));
});
const deno = spawn(
  'npx',
  ['-y', 'deno@2', 'run', '--config', 'supabase/functions/wdb-online/deno.json', '--allow-net', '--allow-read', '--allow-env', 'online-dev/deno-smoke.deno.ts'],
  { stdio: 'inherit', shell: true },
);
const code = await new Promise((ok) => deno.on('exit', ok));
pg.kill();
process.exit(code ?? 1);
