// Edge Function から Postgres を使うための部品（postgres.js）。
// 1操作 = 1トランザクション（sql.begin）。コミット後に Realtime で「変更あり」を通知する。
import type postgres from 'postgres';

export type Row = Record<string, unknown>;
export interface Db {
  tx<T>(fn: (q: (text: string, params?: unknown[]) => Promise<Row[]>) => Promise<T>): Promise<T>;
  notify(roomId: string, rev: number): Promise<void>;
}

export function createDb(sql: postgres.Sql): Db {
  return {
    tx: <T>(fn: (q: (text: string, params?: unknown[]) => Promise<Row[]>) => Promise<T>) =>
      sql.begin((t) => fn((text, params) => t.unsafe(text, (params ?? []) as never[]) as unknown as Promise<Row[]>)) as Promise<T>,
    notify: async (roomId: string, rev: number) => {
      // 参加者の非公開チャンネルへ「変更あり」だけを送る（内容は各自が RLS 付きで読み直す）
      await sql.unsafe(`select realtime.send(jsonb_build_object('rev', $2::int), 'changed', $1, true)`, [`wdb:${roomId}`, rev]);
    },
  };
}
