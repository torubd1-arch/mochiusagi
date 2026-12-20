// 端末の保存領域。IndexedDB（ふだん）と メモリ（テスト・IndexedDB が使えないとき）の2つ。
import type { Kind } from '../core/types';

export interface StoredRec {
  id: string;
  kind: Kind;
  data: unknown;
  deleted: boolean;
  updatedAt: string;
  /** まだ サーバーに 送っていない */
  dirty: boolean;
}

export interface StoredBlob {
  id: string;
  mime: string;
  blob: Blob;
  /** サーバーに アップロード済み（同期しない モードでは 使わない） */
  uploaded: boolean;
}

export interface LocalDB {
  loadAll(): Promise<StoredRec[]>;
  put(recs: StoredRec[]): Promise<void>;
  get(id: string): Promise<StoredRec | undefined>;
  dirty(): Promise<StoredRec[]>;
  /** 送ったあと、そのあいだに 変わっていなければ dirty を外す */
  markClean(sent: { id: string; updatedAt: string }[]): Promise<void>;
  getMeta<T>(key: string): Promise<T | undefined>;
  setMeta(key: string, value: unknown): Promise<void>;
  putBlob(b: StoredBlob): Promise<void>;
  getBlob(id: string): Promise<StoredBlob | undefined>;
  pendingBlobs(): Promise<StoredBlob[]>;
  /** すべて消す（ログアウト時など） */
  clear(): Promise<void>;
}

export class MemoryDB implements LocalDB {
  recs = new Map<string, StoredRec>();
  blobs = new Map<string, StoredBlob>();
  meta = new Map<string, unknown>();
  async loadAll() { return [...this.recs.values()].map((r) => ({ ...r })); }
  async put(recs: StoredRec[]) { for (const r of recs) this.recs.set(r.id, { ...r }); }
  async get(id: string) { const r = this.recs.get(id); return r && { ...r }; }
  async dirty() { return [...this.recs.values()].filter((r) => r.dirty).map((r) => ({ ...r })); }
  async markClean(sent: { id: string; updatedAt: string }[]) {
    for (const s of sent) {
      const r = this.recs.get(s.id);
      if (r && r.updatedAt === s.updatedAt) r.dirty = false;
    }
  }
  async getMeta<T>(key: string) { return this.meta.get(key) as T | undefined; }
  async setMeta(key: string, value: unknown) { this.meta.set(key, value); }
  async putBlob(b: StoredBlob) { this.blobs.set(b.id, { ...b }); }
  async getBlob(id: string) { return this.blobs.get(id); }
  async pendingBlobs() { return [...this.blobs.values()].filter((b) => !b.uploaded); }
  async clear() { this.recs.clear(); this.blobs.clear(); this.meta.clear(); }
}

const req = <T>(r: IDBRequest<T>) => new Promise<T>((ok, ng) => { r.onsuccess = () => ok(r.result); r.onerror = () => ng(r.error); });
const done = (tx: IDBTransaction) => new Promise<void>((ok, ng) => { tx.oncomplete = () => ok(); tx.onerror = () => ng(tx.error); tx.onabort = () => ng(tx.error ?? new Error('保存が中断されました')); });

export class IdbDB implements LocalDB {
  private db: Promise<IDBDatabase>;
  constructor(name: string) {
    this.db = new Promise((ok, ng) => {
      const open = indexedDB.open(name, 1);
      open.onupgradeneeded = () => {
        const db = open.result;
        db.createObjectStore('recs', { keyPath: 'id' });
        db.createObjectStore('blobs', { keyPath: 'id' });
        db.createObjectStore('meta');
      };
      open.onsuccess = () => ok(open.result);
      open.onerror = () => ng(open.error);
    });
  }
  private async tx(stores: string[], mode: IDBTransactionMode) {
    return (await this.db).transaction(stores, mode);
  }
  async loadAll() { return req((await this.tx(['recs'], 'readonly')).objectStore('recs').getAll()) as Promise<StoredRec[]>; }
  async put(recs: StoredRec[]) {
    if (!recs.length) return;
    const tx = await this.tx(['recs'], 'readwrite');
    const st = tx.objectStore('recs');
    for (const r of recs) st.put(r);
    await done(tx);
  }
  async get(id: string) { return req((await this.tx(['recs'], 'readonly')).objectStore('recs').get(id)) as Promise<StoredRec | undefined>; }
  async dirty() { return (await this.loadAll()).filter((r) => r.dirty); }
  async markClean(sent: { id: string; updatedAt: string }[]) {
    if (!sent.length) return;
    const tx = await this.tx(['recs'], 'readwrite');
    const st = tx.objectStore('recs');
    for (const s of sent) {
      const g = st.get(s.id);
      g.onsuccess = () => {
        const r = g.result as StoredRec | undefined;
        if (r && r.updatedAt === s.updatedAt && r.dirty) st.put({ ...r, dirty: false });
      };
    }
    await done(tx);
  }
  async getMeta<T>(key: string) { return req((await this.tx(['meta'], 'readonly')).objectStore('meta').get(key)) as Promise<T | undefined>; }
  async setMeta(key: string, value: unknown) {
    const tx = await this.tx(['meta'], 'readwrite');
    tx.objectStore('meta').put(value, key);
    await done(tx);
  }
  async putBlob(b: StoredBlob) {
    const tx = await this.tx(['blobs'], 'readwrite');
    tx.objectStore('blobs').put(b);
    await done(tx);
  }
  async getBlob(id: string) { return req((await this.tx(['blobs'], 'readonly')).objectStore('blobs').get(id)) as Promise<StoredBlob | undefined>; }
  async pendingBlobs() { return ((await req((await this.tx(['blobs'], 'readonly')).objectStore('blobs').getAll())) as StoredBlob[]).filter((b) => !b.uploaded); }
  async clear() {
    const tx = await this.tx(['recs', 'blobs', 'meta'], 'readwrite');
    for (const s of ['recs', 'blobs', 'meta']) tx.objectStore(s).clear();
    await done(tx);
  }
}

/** 端末の保存領域を開く（アカウントごとに分ける） */
export function openLocal(account: string): LocalDB {
  try {
    if (typeof indexedDB !== 'undefined') return new IdbDB(`appkobo-${account}`);
  } catch {
    /* プライベートモードなど */
  }
  return new MemoryDB();
}
