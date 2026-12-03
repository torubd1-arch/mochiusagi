// 開発用：本番と同じマイグレーションを流した PGlite を、Postgres のネットワークプロトコルで公開する。
// Deno から本番と同じドライバー（postgres.js）で接続して Edge Function の DB 部分を確かめるのに使う。
import { PGLiteSocketServer } from '@electric-sql/pglite-socket';
import { join } from 'node:path';
import { createTestDb } from './pglite-db';

const ROOT = process.env.WDB_ROOT ?? process.cwd();
const PORT = Number(process.env.WDB_PG_PORT ?? 54398);

const db = await createTestDb(join(ROOT, 'supabase/migrations'));
const server = new PGLiteSocketServer({ db: db.pg, port: PORT, host: '127.0.0.1' });
await server.start();
console.log(`[wdb-pg] postgres://postgres@127.0.0.1:${PORT}/postgres`);
