// サーバー（Supabase）とのやりとりの形。テストでは メモリ版を使う。
import type { Kind } from '../core/types';

export interface RemoteRow {
  id: string;
  kind: Kind;
  data: unknown;
  deleted: boolean;
  updated_at: string;
  rev: number;
}

export interface PushRow {
  id: string;
  kind: Kind;
  data: unknown;
  deleted: boolean;
  updated_at: string;
}

export interface Remote {
  /** rev が sinceRev より大きい 行を rev の順に（最大 limit 件） */
  pull(sinceRev: number, limit: number): Promise<RemoteRow[]>;
  /** 追加・更新（同じ ID は 新しい updated_at の方が残る） */
  push(rows: PushRow[]): Promise<void>;
  uploadImage(id: string, blob: Blob, mime: string): Promise<void>;
  downloadImage(id: string): Promise<Blob | null>;
}

/** テスト用：サーバーの代わり（ユーザーごとに分け、後勝ち・rev も サーバーと同じ動き） */
export class MemoryServer {
  rows = new Map<string, RemoteRow & { user: string }>();
  images = new Map<string, { user: string; blob: Blob }>();
  rev = 0;
  /** 次の通信を失敗させる（オフラインの代わり） */
  offline = false;
  forUser(user: string): Remote {
    const check = () => {
      if (this.offline) throw new Error('ネットワークにつながりません');
    };
    return {
      pull: async (sinceRev, limit) => {
        check();
        return [...this.rows.values()].filter((r) => r.user === user && r.rev > sinceRev).sort((a, b) => a.rev - b.rev).slice(0, limit)
          .map(({ user: _u, ...r }) => ({ ...r, data: structuredClone(r.data) }));
      },
      push: async (rows) => {
        check();
        for (const r of rows) {
          const cur = this.rows.get(r.id);
          if (cur && cur.user !== user) throw new Error('permission denied');
          if (cur && cur.updated_at > r.updated_at) continue;
          this.rows.set(r.id, { ...r, data: structuredClone(r.data), user, rev: ++this.rev });
        }
      },
      uploadImage: async (id, blob) => {
        check();
        this.images.set(`${user}/${id}`, { user, blob });
      },
      downloadImage: async (id) => {
        check();
        return this.images.get(`${user}/${id}`)?.blob ?? null;
      },
    };
  }
}
