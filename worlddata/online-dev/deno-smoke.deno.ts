// Edge Function の DB 部分（db.ts ＋ core.js ＋ postgres.js）を Deno で動かし、対戦を1回最後まで通す確認。
// 実行：npm run online:smoke（PGlite をソケットで公開してから実行する）
import postgres from 'postgres';
import { DataSet, handle } from '../supabase/functions/wdb-online/core.js';
import { createDb } from '../supabase/functions/wdb-online/db.ts';

const url = Deno.env.get('WDB_PG_URL') ?? 'postgres://postgres@127.0.0.1:54398/postgres';
const sql = postgres(url, { max: 1, prepare: false, ssl: false, onnotice: () => {} });
const db = createDb(sql);

const read = async (n: string) => JSON.parse(await Deno.readTextFile(new URL(`../public/data/${n}`, import.meta.url)));
const data = new DataSet({ meta: await read('meta.json'), countries: await read('countries.json'), stats: await read('stats.json'), values: await read('values.json') });

const host = crypto.randomUUID();
const guest = crypto.randomUUID();
// deno-lint-ignore no-explicit-any
const call = async (userId: string, body: Record<string, unknown>): Promise<any> => {
  const r = await handle({ db, userId, ip: '127.0.0.1', loadData: async () => data }, body);
  if (!r.ok) throw new Error(`${body.action}: ${r.error} ${r.message}`);
  return r;
};
// deno-lint-ignore no-explicit-any
const view = async (userId: string, roomId: string): Promise<any> => (await call(userId, { action: 'view', roomId })).view;

const c = await call(host, { action: 'create', name: 'ホスト', mode: 'standard' });
const roomId = c.roomId;
await call(guest, { action: 'join', code: c.view.code, name: 'ゲスト' });
await call(host, { action: 'ready', roomId, ready: true });
await call(guest, { action: 'ready', roomId, ready: true });
await call(host, { action: 'start', roomId });
const matchNo = (await view(host, roomId)).matchNo;
for (const u of [host, guest]) {
  const v = await view(u, roomId);
  await call(u, { action: 'select', roomId, matchNo, cards: v.battle.myHand.slice(0, 7) });
}
for (let round = 0; round < 7; round++) {
  for (const u of [guest, host]) {
    const v = await view(u, roomId);
    await call(u, { action: 'play', roomId, matchNo, round, card: v.battle.myRemaining[0] });
  }
  await call(host, { action: 'ack', roomId, matchNo, round });
  await call(guest, { action: 'ack', roomId, matchNo, round });
}
const fin = await view(host, roomId);
if (fin.status !== 'finished' || fin.battle.results.length !== 7) throw new Error('対戦が最後まで進みませんでした');
// 頻度制限の SQL（make_interval）も通ること
const r = await handle({ db, userId: crypto.randomUUID(), ip: '127.0.0.9', loadData: async () => data }, { action: 'join', code: '000001', name: 'X' });
if (r.ok || (r.error !== 'NOT_FOUND' && r.error !== 'FULL')) throw new Error(`想定外: ${JSON.stringify(r)}`);
// JSON の列が「JSON の形をした文字列」ではなく、オブジェクト・配列として保存されていること
// （postgres.js は jsonb の引数を JSON 化するため、文字列を渡すと二重に変換される。2026-12-03 に本番で発生）
const types = await sql.unsafe(`
  select 'views' as t, jsonb_typeof(view) as k from public.wdb_views
  union all select 'state', jsonb_typeof(state) from public.wdb_private_state
  union all select 'hands', jsonb_typeof(dealt) from public.wdb_hands
  union all select 'results', jsonb_typeof(cards) from public.wdb_round_results
  union all select 'topics', jsonb_typeof(topics) from public.wdb_rooms where topics is not null`);
const bad = types.filter((r) => r.k === 'string');
if (bad.length) throw new Error(`JSON が文字列として保存されています: ${[...new Set(bad.map((r) => r.t))].join(', ')}`);
console.log(`deno-smoke OK: 7ラウンド完走（${fin.battle.wins[0]}-${fin.battle.wins[1]}）`);
await sql.end();
