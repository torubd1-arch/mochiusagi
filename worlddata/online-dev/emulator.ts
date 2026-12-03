// ローカル疑似サーバー（自動テスト・開発用）。Supabase の代わりに次を提供する：
//   POST /auth/v1/anon               匿名ログイン（ユーザーIDとトークンを発行）
//   POST /functions/v1/wdb-online    Edge Function と同じサーバー処理（src/online/server/core.ts）
//   GET  /rest/v1/wdb_views?room_id= 本人用の表示データ（RLS を受けて読む）
//   GET  /realtime/v1/events         変更通知と在席状況（Server-Sent Events。参加者だけ）
//   POST /__test/sql                 テスト専用：管理者として SQL を実行（時間を進めるなど）
// データベースは PGlite に本番と同じマイグレーションを流し込んだもの。
import { createHmac, randomBytes, randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { join } from 'node:path';
import { DataSet } from '../src/data/dataset';
import { handle } from '../src/online/server/core';
import { createTestDb } from './pglite-db';

const ROOT = process.env.WDB_ROOT ?? process.cwd();
const PORT = Number(process.env.WDB_EMULATOR_PORT ?? 54399);
const SECRET = randomBytes(32);

const read = (n: string) => JSON.parse(readFileSync(join(ROOT, 'public/data', n), 'utf8'));
const data = new DataSet({ meta: read('meta.json'), countries: read('countries.json'), stats: read('stats.json'), values: read('values.json') });

const sign = (uid: string) => createHmac('sha256', SECRET).update(uid).digest('hex');
function userFromToken(token: string | null | undefined): string | null {
  if (!token) return null;
  const [uid, sig] = token.split('.');
  return uid && sig === sign(uid) ? uid : null;
}

interface Client { res: ServerResponse; seat: number; uid: string }
const rooms = new Map<string, Set<Client>>();

function send(c: Client, event: string, payload: unknown) {
  c.res.write(`event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`);
}
function presence(roomId: string) {
  const set = rooms.get(roomId);
  if (!set) return;
  const seats = [...new Set([...set].map((c) => c.seat))];
  set.forEach((c) => send(c, 'presence', { seats }));
}

async function main() {
  const db = await createTestDb(join(ROOT, 'supabase/migrations'));
  db.onNotify((roomId, rev) => rooms.get(roomId)?.forEach((c) => send(c, 'changed', { rev })));

  const cors = {
    'access-control-allow-origin': '*',
    'access-control-allow-headers': 'authorization, content-type, x-wdb-ip',
    'access-control-allow-methods': 'GET, POST, OPTIONS',
  };
  const json = (res: ServerResponse, status: number, body: unknown) => {
    res.writeHead(status, { ...cors, 'content-type': 'application/json' });
    res.end(JSON.stringify(body));
  };
  const body = (req: IncomingMessage) =>
    new Promise<unknown>((ok, ng) => {
      let s = '';
      req.on('data', (d) => (s += d));
      req.on('end', () => { try { ok(s ? JSON.parse(s) : {}); } catch (e) { ng(e); } });
    });

  const server = createServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? '/', 'http://localhost');
      if (req.method === 'OPTIONS') { res.writeHead(204, cors); res.end(); return; }
      const bearer = (req.headers.authorization ?? '').replace(/^Bearer\s+/i, '');

      if (req.method === 'POST' && url.pathname === '/auth/v1/anon') {
        const userId = randomUUID();
        return json(res, 200, { userId, token: `${userId}.${sign(userId)}` });
      }

      if (req.method === 'POST' && url.pathname === '/functions/v1/wdb-online') {
        const uid = userFromToken(bearer);
        if (!uid) return json(res, 401, { ok: false, error: 'UNAUTHORIZED', message: '認証が必要です' });
        const ip = String(req.headers['x-wdb-ip'] ?? req.socket.remoteAddress ?? '');
        const r = await handle({ db, userId: uid, ip, loadData: async () => data }, await body(req));
        return json(res, 200, r);
      }

      if (req.method === 'GET' && url.pathname === '/rest/v1/wdb_views') {
        const uid = userFromToken(bearer);
        if (!uid) return json(res, 401, { message: 'JWT required' });
        const rows = await db.asUser(uid, 'select view from public.wdb_views where room_id::text = $1', [url.searchParams.get('room_id') ?? '']);
        return json(res, 200, rows);
      }

      if (req.method === 'GET' && url.pathname === '/realtime/v1/events') {
        const uid = userFromToken(url.searchParams.get('token'));
        const roomId = url.searchParams.get('room') ?? '';
        const topic = `wdb:${roomId}`;
        // realtime.messages の RLS と同じ条件で、参加者だけ購読を許可する
        const allowed = uid
          ? (await db.asUser(uid, `select exists (select 1 from public.wdb_players p where p.user_id = auth.uid() and 'wdb:' || p.room_id::text = realtime.topic()) as ok`, [], topic))[0].ok
          : false;
        if (!allowed) return json(res, 403, { message: 'Unauthorized: You do not have permissions to read from this Channel topic' });
        res.writeHead(200, { ...cors, 'content-type': 'text/event-stream', 'cache-control': 'no-cache', connection: 'keep-alive' });
        res.write(': connected\n\n');
        const c: Client = { res, seat: Number(url.searchParams.get('seat')), uid: uid as string };
        if (!rooms.has(roomId)) rooms.set(roomId, new Set());
        rooms.get(roomId)!.add(c);
        presence(roomId);
        const hb = setInterval(() => res.write(': hb\n\n'), 10_000);
        req.on('close', () => {
          clearInterval(hb);
          rooms.get(roomId)?.delete(c);
          presence(roomId);
        });
        return;
      }

      if (req.method === 'POST' && url.pathname === '/__test/sql' && process.env.WDB_EMULATOR_TEST === '1') {
        const b = (await body(req)) as { sql: string; params?: unknown[] };
        return json(res, 200, await db.admin(b.sql, b.params));
      }

      if (req.method === 'GET' && url.pathname === '/health') return json(res, 200, { ok: true });
      json(res, 404, { message: 'not found' });
    } catch (e) {
      console.error(e);
      if (!res.headersSent) json(res, 500, { ok: false, error: 'SERVER_ERROR', message: String(e) });
    }
  });
  server.listen(PORT, () => console.log(`[wdb-emulator] http://localhost:${PORT}`));
}

void main();
