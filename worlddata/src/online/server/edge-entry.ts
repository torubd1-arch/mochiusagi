// Edge Function（Deno）に同梱するサーバー処理の入口。
// npm run online:build で supabase/functions/wdb-online/core.js に1ファイルへまとめる。
export { handle } from './core';
export type { Db, Sql, Row, ServerContext } from './core';
export { DataSet } from '../../data/dataset';
