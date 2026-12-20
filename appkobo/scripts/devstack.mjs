#!/usr/bin/env node
// テスト用の「手元の Supabase もどき」。本物の PostgreSQL ＋ PostgREST に、ログイン（GoTrue の一部）と
// ストレージ（Storage API の一部）の代わりを つないで、http://127.0.0.1:54321 で Supabase と同じ URL の形で動かす。
// RLS・ストレージのポリシーは 本番と同じ supabase/migrations の SQL を そのまま使う（ログイン・ストレージの代わりも
// DB の ロール authenticated ＋ JWT の sub で 本番と同じポリシーを通す）。
//
//   node scripts/devstack.mjs            起動（Ctrl+C で終了）。E2E テストが自動で起動する
//   node scripts/devstack.mjs --test-db  RLS・ストレージのポリシー・後勝ちを DB で確かめて終了
//   node scripts/devstack.mjs --anon-key テスト用の公開キー（.env.e2e に書く値）を表示
//
// 必要なもの：Linux の PostgreSQL 16（initdb・pg_ctl）、PostgREST（なければ GitHub から .devstack/ に取得）。
// 本番では使わない。秘密の値は テスト専用の固定値だけ。
import { execFileSync, spawn } from 'node:child_process';
import { createServer, request as httpRequest } from 'node:http';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { scryptSync, randomBytes, timingSafeEqual } from 'node:crypto';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { SignJWT, jwtVerify } from 'jose';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const STATE = join(ROOT, '.devstack');
const PG_BIN = process.env.PG_BIN || '/usr/lib/postgresql/16/bin';
const PG_DATA = process.env.DEVSTACK_PGDATA || '/tmp/appkobo-devstack-pg';
const PG_PORT = Number(process.env.DEVSTACK_PG_PORT || 54329);
const PGRST_PORT = Number(process.env.DEVSTACK_PGRST_PORT || 54330);
const GATEWAY_PORT = Number(process.env.DEVSTACK_PORT || 54321);
const DB = 'kobo';
// テスト専用の固定の鍵（本番の Supabase とは無関係）
const JWT_SECRET = 'appkobo-devstack-test-only-secret-0123456789';
const key = new TextEncoder().encode(JWT_SECRET);
export const USERS = [
  { id: '0b5c4a3e-1111-4c1a-9b1a-000000000001', email: 'me@example.com', password: 'kobo-pass-1' },
  { id: '0b5c4a3e-2222-4c1a-9b1a-000000000002', email: 'other@example.com', password: 'kobo-pass-2' },
];

const asPg = (cmd, args, opts = {}) => {
  const runAs = process.getuid && process.getuid() === 0 ? ['runuser', ['-u', 'postgres', '--', cmd, ...args]] : [cmd, args];
  return execFileSync(runAs[0], runAs[1], { stdio: 'pipe', ...opts }).toString();
};

function startPostgres() {
  if (!existsSync(join(PG_DATA, 'PG_VERSION'))) {
    mkdirSync(PG_DATA, { recursive: true });
    if (process.getuid && process.getuid() === 0) execFileSync('chown', ['-R', 'postgres:postgres', PG_DATA]);
    asPg(join(PG_BIN, 'initdb'), ['-D', PG_DATA, '-U', 'postgres', '--auth=trust', '-E', 'UTF8', '--locale=C']);
  }
  try {
    asPg(join(PG_BIN, 'pg_ctl'), ['-D', PG_DATA, 'status']);
  } catch {
    asPg(join(PG_BIN, 'pg_ctl'), ['-D', PG_DATA, '-w', '-l', join(PG_DATA, 'log.txt'), '-o', `-p ${PG_PORT} -k /tmp -c listen_addresses=127.0.0.1`, 'start']);
  }
}
function stopPostgres() {
  try { asPg(join(PG_BIN, 'pg_ctl'), ['-D', PG_DATA, '-m', 'fast', 'stop']); } catch { /* 止まっている */ }
}

const admin = (db = 'postgres') => new pg.Client({ host: '/tmp', port: PG_PORT, user: 'postgres', database: db });

async function resetDb() {
  const c = admin();
  await c.connect();
  await c.query(`select pg_terminate_backend(pid) from pg_stat_activity where datname = '${DB}' and pid <> pg_backend_pid()`);
  await c.query(`drop database if exists ${DB}`);
  await c.query(`create database ${DB}`);
  await c.end();
  const d = admin(DB);
  await d.connect();
  await d.query(readFileSync(join(ROOT, 'tests/db/supabase-shim.sql'), 'utf8'));
  await d.query(readFileSync(join(ROOT, 'supabase/migrations/20261220000000_appkobo.sql'), 'utf8'));
  for (const u of USERS) await d.query('insert into auth.users (id, email, password_hash) values ($1, $2, $3)', [u.id, u.email, hash(u.password)]);
  await d.end();
}

function hash(pw) {
  const salt = randomBytes(16);
  return `${salt.toString('hex')}:${scryptSync(pw, salt, 32).toString('hex')}`;
}
function verify(pw, stored) {
  const [s, h] = stored.split(':');
  return timingSafeEqual(scryptSync(pw, Buffer.from(s, 'hex'), 32), Buffer.from(h, 'hex'));
}

export async function anonKey() {
  return new SignJWT({ role: 'anon', iss: 'appkobo-devstack' }).setProtectedHeader({ alg: 'HS256', typ: 'JWT' }).setIssuedAt(1700000000).setExpirationTime(4102444800).sign(key);
}
async function accessToken(u) {
  return new SignJWT({ role: 'authenticated', aud: 'authenticated', email: u.email, session_id: randomBytes(8).toString('hex') })
    .setProtectedHeader({ alg: 'HS256', typ: 'JWT' }).setSubject(u.id).setIssuedAt().setExpirationTime('1h').sign(key);
}

// 本物と同じ ポリシーを通すため、DB には ロール authenticated ＋ JWT の sub で 入る
async function asUser(pool, sub, fn) {
  const c = await pool.connect();
  try {
    await c.query('begin');
    await c.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ sub, role: 'authenticated' })]);
    await c.query('set local role authenticated');
    const r = await fn(c);
    await c.query('commit');
    return r;
  } catch (e) {
    await c.query('rollback').catch(() => {});
    throw e;
  } finally {
    c.release();
  }
}

// ---- RLS の テスト（--test-db） ----
async function testDb() {
  const pool = new pg.Pool({ host: '/tmp', port: PG_PORT, user: 'postgres', database: DB });
  const [me, other] = USERS;
  const results = [];
  const check = async (name, fn) => {
    try {
      await fn();
      results.push(['OK', name]);
    } catch (e) {
      results.push(['NG', `${name}：${e.message}`]);
    }
  };
  const expectError = async (p, re) => {
    try { await p; } catch (e) { if (!re || re.test(e.message)) return; throw new Error(`ちがうエラー：${e.message}`); }
    throw new Error('エラーになりませんでした');
  };
  const id1 = '11111111-aaaa-4aaa-8aaa-000000000001';
  await check('本人は自分の記録を追加・読める', async () => {
    await asUser(pool, me.id, (c) => c.query(`insert into kobo_records (id, kind, data, updated_at) values ($1, 'app', '{"name":"ひみつのアプリ"}', '2026-12-01T00:00:00Z')`, [id1]));
    const r = await asUser(pool, me.id, (c) => c.query('select data->>\'name\' as n, user_id from kobo_records'));
    if (r.rows.length !== 1 || r.rows[0].n !== 'ひみつのアプリ' || r.rows[0].user_id !== me.id) throw new Error(JSON.stringify(r.rows));
  });
  await check('他のユーザーには見えない（0件）', async () => {
    const r = await asUser(pool, other.id, (c) => c.query('select * from kobo_records'));
    if (r.rows.length) throw new Error(`${r.rows.length}件見えた`);
  });
  await check('他のユーザーは更新・削除できない（0件）', async () => {
    const u = await asUser(pool, other.id, (c) => c.query(`update kobo_records set data = '{"name":"x"}', updated_at = now() + interval '1 day' where id = $1`, [id1]));
    const d = await asUser(pool, other.id, (c) => c.query('delete from kobo_records where id = $1', [id1]));
    if (u.rowCount || d.rowCount) throw new Error(`update ${u.rowCount} / delete ${d.rowCount}`);
  });
  await check('他人の user_id では追加できない', async () => {
    await expectError(asUser(pool, other.id, (c) => c.query(`insert into kobo_records (id, user_id, kind, data) values (gen_random_uuid(), $1, 'app', '{}')`, [me.id])), /row-level security/);
  });
  await check('同じ ID を上書きしようとしても（upsert）他人の行は変えられない', async () => {
    await expectError(asUser(pool, other.id, (c) => c.query(`insert into kobo_records (id, kind, data) values ($1, 'app', '{"name":"乗っ取り"}') on conflict (id) do update set data = excluded.data`, [id1])), /row-level security|duplicate key/);
    const r = await asUser(pool, me.id, (c) => c.query('select data->>\'name\' as n from kobo_records where id = $1', [id1]));
    if (r.rows[0].n !== 'ひみつのアプリ') throw new Error('書きかわった');
  });
  await check('未ログイン（anon）は読めない', async () => {
    const c = await pool.connect();
    try {
      await c.query('begin');
      await c.query('set local role anon');
      await expectError(c.query('select * from kobo_records'), /permission denied/);
    } finally {
      await c.query('rollback').catch(() => {});
      c.release();
    }
  });
  await check('後勝ち：古い updated_at の更新は無視される（rev も進まない）', async () => {
    const before = await asUser(pool, me.id, (c) => c.query('select rev from kobo_records where id = $1', [id1]));
    await asUser(pool, me.id, (c) => c.query(`update kobo_records set data = '{"name":"古い更新"}', updated_at = '2026-11-01T00:00:00Z' where id = $1`, [id1]));
    const after = await asUser(pool, me.id, (c) => c.query('select rev, data->>\'name\' as n from kobo_records where id = $1', [id1]));
    if (after.rows[0].n !== 'ひみつのアプリ' || after.rows[0].rev !== before.rows[0].rev) throw new Error(JSON.stringify(after.rows[0]));
    await asUser(pool, me.id, (c) => c.query(`update kobo_records set data = '{"name":"新しい更新"}', updated_at = '2026-12-02T00:00:00Z' where id = $1`, [id1]));
    const nw = await asUser(pool, me.id, (c) => c.query('select rev, data->>\'name\' as n from kobo_records where id = $1', [id1]));
    if (nw.rows[0].n !== '新しい更新' || Number(nw.rows[0].rev) <= Number(before.rows[0].rev)) throw new Error(JSON.stringify(nw.rows[0]));
  });
  await check('持ち主（user_id）は変えられない', async () => {
    await expectError(asUser(pool, me.id, (c) => c.query('update kobo_records set user_id = $2, updated_at = now() + interval \'2 day\' where id = $1', [id1, other.id])), /row-level security|変更できません/);
  });
  await check('画像：自分のフォルダには保存・読める', async () => {
    await asUser(pool, me.id, (c) => c.query(`insert into storage.objects (bucket_id, name, body) values ('kobo-images', $1, '\\x01')`, [`${me.id}/img1`]));
    const r = await asUser(pool, me.id, (c) => c.query('select name from storage.objects'));
    if (r.rows.length !== 1) throw new Error(`${r.rows.length}件`);
  });
  await check('画像：他人のフォルダには保存できず、他人の画像は見えない', async () => {
    await expectError(asUser(pool, other.id, (c) => c.query(`insert into storage.objects (bucket_id, name, body) values ('kobo-images', $1, '\\x01')`, [`${me.id}/img2`])), /row-level security/);
    const r = await asUser(pool, other.id, (c) => c.query('select name from storage.objects'));
    const d = await asUser(pool, other.id, (c) => c.query('delete from storage.objects'));
    if (r.rows.length || d.rowCount) throw new Error(`見えた ${r.rows.length} / 消せた ${d.rowCount}`);
  });
  await check('画像のバケットは非公開', async () => {
    const r = await pool.query(`select public from storage.buckets where id = 'kobo-images'`);
    if (r.rows[0].public !== false) throw new Error('public');
  });
  await pool.end();
  for (const [s, n] of results) console.log(`${s === 'OK' ? '✓' : '✗'} ${n}`);
  const ng = results.filter((r) => r[0] !== 'OK').length;
  console.log(`\nRLS テスト：${results.length - ng} 件 成功 / ${ng} 件 失敗`);
  return ng === 0;
}

// ---- PostgREST ----
function postgrestBin() {
  if (process.env.PGRST_BIN) return process.env.PGRST_BIN;
  const bin = join(STATE, 'postgrest');
  if (!existsSync(bin)) {
    mkdirSync(STATE, { recursive: true });
    const url = 'https://github.com/PostgREST/postgrest/releases/download/v12.2.3/postgrest-v12.2.3-linux-static-x64.tar.xz';
    console.log(`PostgREST を取得：${url}`);
    execFileSync('sh', ['-c', `curl -sSL "${url}" | tar xJ -C "${STATE}"`]);
  }
  return bin;
}

function startPostgrest() {
  const child = spawn(postgrestBin(), [], {
    env: {
      ...process.env,
      PGRST_DB_URI: `postgres://authenticator:authenticator@127.0.0.1:${PG_PORT}/${DB}`,
      PGRST_DB_SCHEMAS: 'public',
      PGRST_DB_ANON_ROLE: 'anon',
      PGRST_JWT_SECRET: JWT_SECRET,
      PGRST_SERVER_PORT: String(PGRST_PORT),
      PGRST_SERVER_HOST: '127.0.0.1',
      PGRST_DB_POOL: '5',
      PGRST_LOG_LEVEL: 'warn',
    },
    stdio: ['ignore', 'inherit', 'inherit'],
  });
  return child;
}

// ---- 入口（Supabase と同じ URL の形にまとめる） ----
async function startGateway() {
  const pool = new pg.Pool({ host: '/tmp', port: PG_PORT, user: 'postgres', database: DB, max: 5 });
  const refresh = new Map(); // refresh_token → user
  const cors = {
    'access-control-allow-origin': '*',
    'access-control-allow-headers': 'authorization, apikey, content-type, prefer, range, x-client-info, x-upsert, cache-control, accept-profile, content-profile, x-supabase-api-version',
    'access-control-allow-methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS, HEAD',
    'access-control-expose-headers': 'content-range, content-type',
  };
  const json = (res, status, body) => {
    res.writeHead(status, { ...cors, 'content-type': 'application/json' });
    res.end(JSON.stringify(body));
  };
  const body = (req) => new Promise((ok) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => ok(Buffer.concat(chunks)));
  });
  const userJson = (u) => ({
    id: u.id, aud: 'authenticated', role: 'authenticated', email: u.email, email_confirmed_at: '2026-01-01T00:00:00Z',
    phone: '', app_metadata: { provider: 'email', providers: ['email'] }, user_metadata: {}, identities: [],
    created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z',
  });
  const session = async (u) => {
    const rt = randomBytes(16).toString('hex');
    refresh.set(rt, u);
    return { access_token: await accessToken(u), token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, refresh_token: rt, user: userJson(u) };
  };
  const bearerUser = async (req) => {
    const h = req.headers.authorization || '';
    const tok = h.startsWith('Bearer ') ? h.slice(7) : '';
    try {
      const { payload } = await jwtVerify(tok, key);
      if (payload.role !== 'authenticated' || !payload.sub) return null;
      return { id: payload.sub, email: payload.email };
    } catch {
      return null;
    }
  };

  const server = createServer(async (req, res) => {
    try {
      if (req.method === 'OPTIONS') {
        res.writeHead(204, cors);
        return res.end();
      }
      const url = new URL(req.url, `http://${req.headers.host}`);
      // データ（PostgREST にそのまま渡す）
      if (url.pathname.startsWith('/rest/v1')) {
        const raw = await body(req);
        const headers = { ...req.headers, host: `127.0.0.1:${PGRST_PORT}` };
        delete headers['content-length'];
        if (raw.length) headers['content-length'] = String(raw.length);
        const p = httpRequest({ host: '127.0.0.1', port: PGRST_PORT, method: req.method, path: url.pathname.slice('/rest/v1'.length) + url.search || '/', headers }, (pr) => {
          res.writeHead(pr.statusCode, { ...pr.headers, ...cors });
          pr.pipe(res);
        });
        p.on('error', (e) => json(res, 502, { message: e.message }));
        return p.end(raw);
      }
      // ログイン
      if (url.pathname.startsWith('/auth/v1')) {
        const path = url.pathname.slice('/auth/v1'.length);
        if (req.method === 'POST' && path === '/token') {
          const b = JSON.parse((await body(req)).toString() || '{}');
          if (url.searchParams.get('grant_type') === 'password') {
            const r = await pool.query('select id, email, password_hash from auth.users where email = $1', [String(b.email || '').toLowerCase()]);
            if (!r.rows.length || !verify(String(b.password || ''), r.rows[0].password_hash)) return json(res, 400, { error: 'invalid_grant', error_description: 'Invalid login credentials', msg: 'Invalid login credentials', code: 'invalid_credentials' });
            return json(res, 200, await session(r.rows[0]));
          }
          if (url.searchParams.get('grant_type') === 'refresh_token') {
            const u = refresh.get(b.refresh_token);
            if (!u) return json(res, 400, { error: 'invalid_grant', error_description: 'Invalid Refresh Token', code: 'refresh_token_not_found' });
            refresh.delete(b.refresh_token);
            return json(res, 200, await session(u));
          }
        }
        if (req.method === 'POST' && path === '/signup') {
          if (process.env.DEVSTACK_SIGNUP !== '1') return json(res, 422, { code: 'signup_disabled', msg: 'Signups not allowed for this instance', error_code: 'signup_disabled' });
          const b = JSON.parse((await body(req)).toString() || '{}');
          const r = await pool.query('insert into auth.users (email, password_hash) values ($1, $2) returning id, email', [String(b.email).toLowerCase(), hash(String(b.password))]);
          return json(res, 200, await session(r.rows[0]));
        }
        if (req.method === 'GET' && path === '/user') {
          const u = await bearerUser(req);
          return u ? json(res, 200, userJson(u)) : json(res, 401, { code: 'bad_jwt', msg: 'invalid JWT' });
        }
        if (req.method === 'POST' && path === '/logout') {
          res.writeHead(204, cors);
          return res.end();
        }
        return json(res, 404, { msg: `devstack: 未対応 ${req.method} ${path}` });
      }
      // ストレージ（ポリシーは DB の storage.objects の RLS で判定）
      const m = /^\/storage\/v1\/object\/(?:authenticated\/)?([^/]+)\/(.+)$/.exec(url.pathname);
      if (m) {
        const [, bucket, name] = m.map(decodeURIComponent);
        const u = await bearerUser(req);
        if (!u) return json(res, 400, { statusCode: '403', error: 'Unauthorized', message: 'login required' });
        if (req.method === 'POST' || req.method === 'PUT') {
          const raw = await body(req);
          try {
            await asUser(pool, u.id, (c) => c.query(
              `insert into storage.objects (bucket_id, name, mime, body) values ($1, $2, $3, $4)
               on conflict (bucket_id, name) do update set body = excluded.body, mime = excluded.mime`,
              [bucket, name, req.headers['content-type'] || 'application/octet-stream', raw]));
          } catch (e) {
            return json(res, 400, { statusCode: '403', error: 'Unauthorized', message: e.message });
          }
          return json(res, 200, { Key: `${bucket}/${name}`, Id: name });
        }
        if (req.method === 'GET') {
          const r = await asUser(pool, u.id, (c) => c.query('select mime, body from storage.objects where bucket_id = $1 and name = $2', [bucket, name]));
          if (!r.rows.length) return json(res, 400, { statusCode: '404', error: 'not_found', message: 'Object not found' });
          res.writeHead(200, { ...cors, 'content-type': r.rows[0].mime });
          return res.end(r.rows[0].body);
        }
      }
      return json(res, 404, { message: `devstack: 未対応 ${req.method} ${url.pathname}` });
    } catch (e) {
      return json(res, 500, { message: e.message });
    }
  });
  await new Promise((ok) => server.listen(GATEWAY_PORT, '127.0.0.1', ok));
  return { server, pool };
}

async function waitFor(fn, ms = 20000) {
  const end = Date.now() + ms;
  for (;;) {
    try { if (await fn()) return; } catch { /* まだ */ }
    if (Date.now() > end) throw new Error('起動を待ちきれませんでした');
    await new Promise((r) => setTimeout(r, 200));
  }
}

async function main() {
  const args = process.argv.slice(2);
  if (args.includes('--anon-key')) {
    console.log(await anonKey());
    return;
  }
  startPostgres();
  await resetDb();
  if (args.includes('--test-db')) {
    const ok = await testDb();
    if (!args.includes('--keep')) stopPostgres();
    process.exit(ok ? 0 : 1);
  }
  const pgrst = startPostgrest();
  await waitFor(async () => (await fetch(`http://127.0.0.1:${PGRST_PORT}/`)).status < 500);
  const { server, pool } = await startGateway();
  console.log(`devstack 起動：http://127.0.0.1:${GATEWAY_PORT}（ユーザー：${USERS.map((u) => u.email).join(', ')}）`);
  const stop = async () => {
    server.close();
    await pool.end().catch(() => {});
    pgrst.kill();
    if (!process.env.DEVSTACK_KEEP_PG) stopPostgres();
    process.exit(0);
  };
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
