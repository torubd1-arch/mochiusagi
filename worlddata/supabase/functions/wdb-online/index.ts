// 地球データバトル：オンライン対戦サーバー（Supabase Edge Function）
// ゲームの進行・お題の決定・カード配布・勝敗判定は core.js（src/online/server/core.ts をまとめたもの）で行う。
// データベースへは SUPABASE_DB_URL で直接つなぎ、1操作を1トランザクションで処理する。
// 秘密鍵はコードに書かない（Supabase が自動で設定する環境変数だけを使う）。
import postgres from 'postgres';
import { createClient } from '@supabase/supabase-js';
import { DataSet, handle } from './core.js';
import { createDb } from './db.ts';

type DataSetT = InstanceType<typeof DataSet>;

const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? '';
const DB_URL = Deno.env.get('SUPABASE_DB_URL') ?? '';
/** 統計データの取得元（公開中のゲームと同じファイルを使う） */
const DATA_BASE_URL = (Deno.env.get('WDB_DATA_BASE_URL') ?? 'https://torubd1-arch.github.io/mochiusagi/worlddata/app/').replace(/\/?$/, '/');
/** 許可するアクセス元（カンマ区切り。未設定なら全て許可。認証はトークンで行う） */
const ALLOWED_ORIGINS = (Deno.env.get('WDB_ALLOWED_ORIGINS') ?? '').split(',').map((s) => s.trim()).filter(Boolean);

function publishableKey(): string {
  try {
    const keys = JSON.parse(Deno.env.get('SUPABASE_PUBLISHABLE_KEYS') ?? '{}') as Record<string, string>;
    if (keys.default) return keys.default;
    const first = Object.values(keys)[0];
    if (first) return first;
  } catch { /* 旧形式 */ }
  return Deno.env.get('SUPABASE_PUBLISHABLE_KEY') ?? Deno.env.get('SUPABASE_ANON_KEY') ?? '';
}

const authClient = createClient(SUPABASE_URL, publishableKey(), { auth: { persistSession: false, autoRefreshToken: false } });

// トランザクションプーラー経由のため prepared statement は使わない
const db = createDb(postgres(DB_URL, { max: 3, prepare: false, idle_timeout: 20 }));

let dataCache: { at: number; data: Promise<DataSetT> } | null = null;
function loadData(): Promise<DataSetT> {
  // 10分ごとに取り直す。対戦中の判定は対戦開始時に保存した値で行うので、更新されても結果は変わらない
  if (!dataCache || Date.now() - dataCache.at > 10 * 60_000) {
    const get = async (n: string) => {
      const r = await fetch(`${DATA_BASE_URL}data/${n}`);
      if (!r.ok) throw new Error(`${n}: HTTP ${r.status}`);
      return r.json();
    };
    const p = Promise.all(['meta.json', 'countries.json', 'stats.json', 'values.json'].map(get))
      .then(([meta, countries, stats, values]) => new DataSet({ meta, countries, stats, values }));
    dataCache = { at: Date.now(), data: p };
    p.catch(() => { dataCache = null; });
  }
  return dataCache.data;
}

function cors(req: Request): Record<string, string> {
  const origin = req.headers.get('origin') ?? '';
  const allow = ALLOWED_ORIGINS.length === 0 ? '*' : ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0];
  return {
    'Access-Control-Allow-Origin': allow,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-retry-count, traceparent, tracestate, baggage',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  };
}

async function userIdOf(req: Request): Promise<string | null> {
  const token = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '');
  if (!token) return null;
  const auth = authClient.auth as unknown as {
    getClaims?: (jwt: string) => Promise<{ data: { claims?: { sub?: string; role?: string } } | null; error: unknown }>;
  };
  if (auth.getClaims) {
    const { data, error } = await auth.getClaims(token);
    if (!error && data?.claims?.sub && data.claims.role === 'authenticated') return data.claims.sub;
    return null;
  }
  const { data, error } = await authClient.auth.getUser(token);
  return error || !data.user ? null : data.user.id;
}

Deno.serve(async (req) => {
  const headers = { ...cors(req), 'Content-Type': 'application/json' };
  if (req.method === 'OPTIONS') return new Response('ok', { headers });
  if (req.method !== 'POST') return new Response(JSON.stringify({ ok: false, error: 'BAD_REQUEST', message: 'POST only' }), { status: 405, headers });
  const userId = await userIdOf(req);
  if (!userId) {
    return new Response(JSON.stringify({ ok: false, error: 'UNAUTHORIZED', message: '認証が必要です' }), { status: 401, headers });
  }
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return new Response(JSON.stringify({ ok: false, error: 'BAD_REQUEST', message: 'JSON が不正です' }), { status: 400, headers });
  }
  const ip = (req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim() || req.headers.get('x-real-ip') || null;
  const result = await handle({ db, userId, ip, loadData }, body);
  return new Response(JSON.stringify(result), { status: 200, headers });
});
