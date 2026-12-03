// テスト・ローカル開発用：PGlite（WebAssembly 版 Postgres）で Supabase のデータベースを再現する。
// 本番と同じマイグレーション SQL を流し込み、Supabase が用意する auth / realtime の最小限の部分だけを代用する。
import { PGlite } from '@electric-sql/pglite';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import type { Db, Row, Sql } from '../src/online/server/core';

/** Supabase 環境にある auth.uid()・realtime.messages・ロールの代用 */
const SUPABASE_STUB = `
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role nologin bypassrls; end if;
end $$;
create schema if not exists auth;
create or replace function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;
grant usage on schema auth to anon, authenticated;
grant usage on schema public to anon, authenticated;
create schema if not exists realtime;
create table if not exists realtime.messages (
  id bigserial primary key,
  topic text not null,
  extension text not null,
  payload jsonb,
  event text,
  private boolean default true,
  inserted_at timestamptz default now()
);
alter table realtime.messages enable row level security;
create or replace function realtime.topic() returns text language sql stable as $$
  select nullif(current_setting('realtime.topic', true), '')
$$;
grant usage on schema realtime to authenticated;
grant select, insert on realtime.messages to authenticated;
grant usage, select on all sequences in schema realtime to authenticated;
`;

export interface TestDb extends Db {
  pg: PGlite;
  /** 管理者（RLS を受けない）として実行 */
  admin: Sql;
  /** 匿名認証ユーザーとして RLS を受けて実行（topic は Realtime のチャンネル名） */
  asUser: (userId: string, text: string, params?: unknown[], topic?: string) => Promise<Row[]>;
  /** 匿名（未ログイン）として実行 */
  asAnon: (text: string, params?: unknown[]) => Promise<Row[]>;
  onNotify: (fn: (roomId: string, rev: number) => void) => void;
}

export async function createTestDb(migrationsDir: string): Promise<TestDb> {
  const pg = await PGlite.create();
  await pg.exec(SUPABASE_STUB);
  for (const f of readdirSync(migrationsDir).filter((x) => x.endsWith('.sql')).sort()) {
    await pg.exec(readFileSync(join(migrationsDir, f), 'utf8'));
  }
  const listeners: ((roomId: string, rev: number) => void)[] = [];
  const admin: Sql = async (text, params) => (await pg.query<Row>(text, params ?? [])).rows;
  const asRole = (role: 'authenticated' | 'anon') => async (userId: string | null, text: string, params?: unknown[], topic?: string) =>
    pg.transaction(async (tx) => {
      await tx.query(`select set_config('request.jwt.claim.sub', $1, true)`, [userId ?? '']);
      await tx.query(`select set_config('realtime.topic', $1, true)`, [topic ?? '']);
      await tx.exec(`set local role ${role}`);
      return (await tx.query<Row>(text, params ?? [])).rows;
    });
  const authed = asRole('authenticated');
  const anon = asRole('anon');
  return {
    pg,
    admin,
    asUser: (u, t, p, topic) => authed(u, t, p, topic),
    asAnon: (t, p) => anon(null, t, p),
    onNotify: (fn) => listeners.push(fn),
    tx: (fn) => pg.transaction(async (tx) => fn(async (text, params) => (await tx.query<Row>(text, params ?? [])).rows)),
    notify: async (roomId, rev) => listeners.forEach((f) => f(roomId, rev)),
  };
}
