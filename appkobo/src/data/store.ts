// アプリ全体の データの入れもの。変更は すぐ画面と端末に反映し、サーバーとは うしろで同期する（オフラインでも使える）。
import { applyRecs, newImageMeta, rec } from '../core/ops';
import { normalize } from '../core/normalize';
import { emptyState, type Rec, type State } from '../core/types';
import type { LocalDB, StoredRec } from './local';
import type { Remote } from './remote';

export interface SyncInfo {
  /** サーバーと同期する モードか */
  enabled: boolean;
  running: boolean;
  /** まだ送っていない 変更の数 */
  pending: number;
  lastSyncAt: string | null;
  error: string | null;
}

export interface Snapshot {
  state: State;
  sync: SyncInfo;
  ready: boolean;
}

const PUSH_CHUNK = 200;
const PULL_LIMIT = 500;

export class Store {
  private snap: Snapshot;
  private listeners = new Set<() => void>();
  private timer: ReturnType<typeof setTimeout> | null = null;
  private syncing: Promise<void> | null = null;
  private again = false;
  private urls = new Map<string, string>();
  private queue: Promise<void> = Promise.resolve();

  constructor(private local: LocalDB, private remote: Remote | null, private opts: { debounceMs?: number } = {}) {
    this.snap = { state: emptyState(), ready: false, sync: { enabled: !!remote, running: false, pending: 0, lastSyncAt: null, error: null } };
  }

  // ---- 画面との つなぎ（useSyncExternalStore） ----
  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };
  getSnapshot = () => this.snap;
  get state() {
    return this.snap.state;
  }
  private set(patch: Partial<Snapshot>) {
    this.snap = { ...this.snap, ...patch };
    for (const l of this.listeners) l();
  }
  private setSync(patch: Partial<SyncInfo>) {
    this.set({ sync: { ...this.snap.sync, ...patch } });
  }

  /** 端末に 保存してある データを 読む */
  async init(): Promise<void> {
    const all = await this.local.loadAll();
    const recs = all.map(toRec).filter((r): r is Rec => !!r);
    this.set({ state: applyRecs(emptyState(), recs), ready: true });
    this.setSync({ pending: all.filter((r) => r.dirty).length, lastSyncAt: (await this.local.getMeta<string>('lastSyncAt')) ?? null });
  }

  /** 変更を反映して保存（順番どおりに 保存する） */
  commit(recs: Rec[]): Promise<void> {
    if (!recs.length) return Promise.resolve();
    this.set({ state: applyRecs(this.snap.state, recs) });
    const stored: StoredRec[] = recs.map((r) => ({ id: r.id, kind: r.kind, data: r.data, deleted: r.deleted, updatedAt: r.updatedAt, dirty: !!this.remote }));
    const p = this.queue.then(() => this.local.put(stored));
    this.queue = p.catch(() => undefined);
    return p.then(() => {
      if (this.remote) {
        this.setSync({ pending: this.snap.sync.pending + recs.length });
        this.schedule();
      }
    });
  }

  /** 少し待ってから同期（続けて変更したときに まとめる） */
  schedule(ms = this.opts.debounceMs ?? 800) {
    if (!this.remote) return;
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      this.timer = null;
      void this.sync();
    }, ms);
  }

  /** サーバーと同期する（送る → 画像を送る → 受けとる）。同時に2回は動かさない */
  sync(): Promise<void> {
    if (!this.remote) return Promise.resolve();
    if (this.syncing) {
      this.again = true;
      return this.syncing;
    }
    this.syncing = (async () => {
      this.setSync({ running: true });
      try {
        do {
          this.again = false;
          await this.queue;
          await this.pushAll();
          await this.pullAll();
        } while (this.again);
        const at = new Date().toISOString();
        await this.local.setMeta('lastSyncAt', at);
        this.setSync({ error: null, lastSyncAt: at, pending: (await this.local.dirty()).length });
      } catch (e) {
        this.setSync({ error: describe(e), pending: (await this.local.dirty().catch(() => [])).length });
      } finally {
        this.syncing = null;
        this.setSync({ running: false });
      }
    })();
    return this.syncing;
  }

  private async pushAll() {
    const remote = this.remote!;
    const dirty = await this.local.dirty();
    for (let i = 0; i < dirty.length; i += PUSH_CHUNK) {
      const part = dirty.slice(i, i + PUSH_CHUNK);
      await remote.push(part.map((r) => ({ id: r.id, kind: r.kind, data: r.data, deleted: r.deleted, updated_at: r.updatedAt })));
      await this.local.markClean(part.map((r) => ({ id: r.id, updatedAt: r.updatedAt })));
    }
    // 画像の本体（情報が 消された 画像は 送らない）
    for (const b of await this.local.pendingBlobs()) {
      const meta = await this.local.get(b.id);
      if (!meta || meta.deleted) continue;
      await remote.uploadImage(b.id, b.blob, b.mime);
      await this.local.putBlob({ ...b, uploaded: true });
    }
  }

  private async pullAll() {
    const remote = this.remote!;
    let since = (await this.local.getMeta<number>('lastRev')) ?? 0;
    for (;;) {
      const rows = await remote.pull(since, PULL_LIMIT);
      if (!rows.length) break;
      const apply: Rec[] = [];
      const save: StoredRec[] = [];
      for (const row of rows) {
        since = Math.max(since, row.rev);
        const cur = await this.local.get(row.id);
        const updatedAt = new Date(row.updated_at).toISOString();
        // 端末で もっと新しく 変えていて まだ送っていないなら、端末の方を残す（次に送る）
        if (cur && cur.dirty && cur.updatedAt > updatedAt) continue;
        if (cur && !cur.dirty && cur.updatedAt === updatedAt && cur.deleted === row.deleted) continue;
        const data = row.deleted ? (cur?.data ?? row.data) : normalize(row.kind, row.data);
        if (!data) continue; // 形の おかしい 行は 無視
        save.push({ id: row.id, kind: row.kind, data, deleted: row.deleted, updatedAt, dirty: false });
        const r = toRec({ id: row.id, kind: row.kind, data, deleted: row.deleted, updatedAt, dirty: false });
        if (r) apply.push(r);
        else if (row.deleted) apply.push({ id: row.id, kind: row.kind, data: data as never, deleted: true, updatedAt });
      }
      await this.local.put(save);
      if (apply.length) this.set({ state: applyRecs(this.snap.state, apply) });
      await this.local.setMeta('lastRev', since);
      if (rows.length < PULL_LIMIT) break;
    }
  }

  // ---- 画像 ----

  /** 画像を登録（縮小ずみの Blob を渡す）。画像 ID を返す */
  async addImage(blob: Blob, mime: string, width: number, height: number): Promise<string> {
    const meta = newImageMeta(mime, width, height, blob.size);
    await this.local.putBlob({ id: meta.id, mime, blob, uploaded: false });
    await this.commit([rec('image', meta)]);
    return meta.id;
  }

  /** 画像の本体（端末になければ サーバーから取る） */
  async imageBlob(id: string): Promise<Blob | null> {
    const b = await this.local.getBlob(id);
    if (b) return b.blob;
    if (!this.remote) return null;
    const got = await this.remote.downloadImage(id).catch(() => null);
    if (got) await this.local.putBlob({ id, mime: got.type || this.snap.state.images.get(id)?.mime || 'image/webp', blob: got, uploaded: true });
    return got;
  }

  /** 画面で使う 画像の URL */
  async imageUrl(id: string): Promise<string | null> {
    const hit = this.urls.get(id);
    if (hit) return hit;
    const b = await this.imageBlob(id);
    if (!b || typeof URL === 'undefined' || !URL.createObjectURL) return null;
    const url = URL.createObjectURL(b);
    this.urls.set(id, url);
    return url;
  }

  /** バックアップから 画像の本体を 入れる（端末に すでに あれば そのまま） */
  async importImage(id: string, mime: string, blob: Blob): Promise<void> {
    if (await this.local.getBlob(id)) return;
    await this.local.putBlob({ id, mime, blob, uploaded: false });
    this.schedule();
  }

  /** 端末に ある 記録と 画像を まるごと 読む（「この端末だけ」の データを アカウントへ 移すとき） */
  async exportLocal(): Promise<{ recs: Rec[]; blobs: { id: string; mime: string; blob: Blob }[] }> {
    const all = await this.local.loadAll();
    const recs = all.map(toRec).filter((r): r is Rec => !!r);
    const blobs: { id: string; mime: string; blob: Blob }[] = [];
    for (const r of recs) {
      if (r.kind !== 'image') continue;
      const b = await this.local.getBlob(r.id);
      if (b) blobs.push({ id: b.id, mime: b.mime, blob: b.blob });
    }
    return { recs, blobs };
  }

  /** 端末のデータを すべて消す（ログアウト時に 選んだとき） */
  async wipe() {
    await this.local.clear();
    this.set({ state: emptyState() });
    this.setSync({ pending: 0, lastSyncAt: null });
  }
}

function toRec(r: StoredRec): Rec | null {
  if (r.deleted) return null;
  const data = normalize(r.kind, r.data);
  return data ? ({ id: r.id, kind: r.kind, data, deleted: false, updatedAt: r.updatedAt } as Rec) : null;
}

export function describe(e: unknown): string {
  const m = e instanceof Error ? e.message : String(e);
  if (/Failed to fetch|NetworkError|network|ネットワーク/i.test(m)) return 'ネットワークにつながっていません。つながったら自動で同期します。';
  if (/JWT|token|401|auth/i.test(m)) return 'ログインの有効期限が切れました。もう一度ログインしてください。';
  return `同期できませんでした（${m}）`;
}
