// IndexedDB の保存（画面に依存しない）。ストアを足すときは DB_VERSION を上げて upgrade に書く
import { openDB, type IDBPDatabase, type DBSchema } from 'idb';
import { DEFAULT_SETTINGS, type Draw, type MediaRecord, type Memory, type Plush, type QuizPlay, type Relation, type Settings, type VillageEvent, type Voice } from './types';

export const DB_NAME = 'nuigurumi-mura';
export const DB_VERSION = 2;

export interface VillageSchema extends DBSchema {
  plushies: { key: string; value: Plush };
  relations: { key: string; value: Relation; indexes: { from: string; to: string } };
  media: { key: string; value: MediaRecord };
  settings: { key: string; value: { key: string; value: unknown } };
  memories: { key: string; value: Memory };
  events: { key: string; value: VillageEvent };
  voices: { key: string; value: Voice; indexes: { plushId: string } };
  quizPlays: { key: string; value: QuizPlay };
  draws: { key: string; value: Draw };
}

/** フェーズ2で足した、id で引くだけのストア */
export interface ListRecords {
  memories: Memory;
  events: VillageEvent;
  voices: Voice;
  quizPlays: QuizPlay;
  draws: Draw;
}
export type ListStore = keyof ListRecords;
export const LIST_STORES = ['memories', 'events', 'voices', 'quizPlays', 'draws'] as const;

export type VillageDB = IDBPDatabase<VillageSchema>;
export const STORES = ['plushies', 'relations', 'media', 'settings', ...LIST_STORES] as const;

export async function openVillageDB(name = DB_NAME): Promise<VillageDB> {
  return openDB<VillageSchema>(name, DB_VERSION, {
    upgrade(db, oldVersion) {
      if (oldVersion < 1) {
        db.createObjectStore('plushies', { keyPath: 'id' });
        const rel = db.createObjectStore('relations', { keyPath: 'id' });
        rel.createIndex('from', 'from');
        rel.createIndex('to', 'to');
        db.createObjectStore('media', { keyPath: 'id' });
        db.createObjectStore('settings', { keyPath: 'key' });
      }
      if (oldVersion < 2) {
        // フェーズ2：思い出・できごと・声・クイズ・ルーレット（いまの データは そのまま）
        db.createObjectStore('memories', { keyPath: 'id' });
        db.createObjectStore('events', { keyPath: 'id' });
        const v = db.createObjectStore('voices', { keyPath: 'id' });
        v.createIndex('plushId', 'plushId');
        db.createObjectStore('quizPlays', { keyPath: 'id' });
        db.createObjectStore('draws', { keyPath: 'id' });
      }
    },
  });
}

/** 保存先がいっぱいのときのエラーか */
export function isQuotaError(e: unknown): boolean {
  const name = (e as { name?: string })?.name ?? '';
  const inner = (e as { inner?: { name?: string } })?.inner?.name ?? '';
  return name === 'QuotaExceededError' || inner === 'QuotaExceededError' || /quota/i.test(String((e as Error)?.message ?? ''));
}

export interface LoadedVillage {
  plushies: Plush[];
  relations: Relation[];
  settings: Settings;
  memories: Memory[];
  events: VillageEvent[];
  voices: Voice[];
  quizPlays: QuizPlay[];
  draws: Draw[];
}

/** DB の中身ぜんぶ（バックアップ・復元用） */
export interface VillageDump {
  plushies: Plush[];
  relations: Relation[];
  media: MediaRecord[];
  settings: { key: string; value: unknown }[];
  memories: Memory[];
  events: VillageEvent[];
  voices: Voice[];
  quizPlays: QuizPlay[];
  draws: Draw[];
}

export class Repo {
  constructor(readonly db: VillageDB) {}

  static async open(name?: string) {
    return new Repo(await openVillageDB(name));
  }

  async loadAll(): Promise<LoadedVillage> {
    const [plushies, relations, settings, memories, events, voices, quizPlays, draws] = await Promise.all([
      this.db.getAll('plushies'),
      this.db.getAll('relations'),
      this.getSettings(),
      this.db.getAll('memories'),
      this.db.getAll('events'),
      this.db.getAll('voices'),
      this.db.getAll('quizPlays'),
      this.db.getAll('draws'),
    ]);
    return { plushies, relations, settings, memories, events, voices, quizPlays, draws };
  }

  /** 思い出・声などを 1 つ保存（新しい media があれば 同じトランザクションで） */
  async putRecord<S extends ListStore>(store: S, rec: ListRecords[S], media: MediaRecord[] = [], removedMedia: string[] = []): Promise<void> {
    const tx = this.db.transaction([store, 'media', 'settings'], 'readwrite');
    for (const m of media) await tx.objectStore('media').put(m);
    await (tx.objectStore(store) as unknown as { put: (v: unknown) => Promise<unknown> }).put(rec);
    for (const id of removedMedia) await tx.objectStore('media').delete(id);
    if (store !== 'quizPlays' && store !== 'draws') await tx.objectStore('settings').put({ key: 'dirtySinceBackup', value: true });
    await tx.done;
  }

  /** 1 つ消す。mediaIds もいっしょに消す */
  async deleteRecord(store: ListStore, id: string, mediaIds: string[] = []): Promise<void> {
    const tx = this.db.transaction([store, 'media', 'settings'], 'readwrite');
    await tx.objectStore(store).delete(id);
    for (const m of mediaIds) await tx.objectStore('media').delete(m);
    await tx.objectStore('settings').put({ key: 'dirtySinceBackup', value: true });
    await tx.done;
  }

  async getSettings(): Promise<Settings> {
    const rows = await this.db.getAll('settings');
    const s: Settings = structuredClone(DEFAULT_SETTINGS);
    for (const r of rows) (s as unknown as Record<string, unknown>)[r.key] = r.value;
    return s;
  }

  async patchSettings(patch: Partial<Settings>): Promise<void> {
    const tx = this.db.transaction('settings', 'readwrite');
    for (const [key, value] of Object.entries(patch)) await tx.store.put({ key, value });
    await tx.done;
  }

  /** ぬいぐるみを保存。新しい子なら住人番号をつける（番号の更新も同じトランザクションで） */
  async savePlush(p: Plush): Promise<Plush> {
    const tx = this.db.transaction(['plushies', 'settings'], 'readwrite');
    let saved = p;
    if (!p.residentNo) {
      const row = await tx.objectStore('settings').get('nextResidentNo');
      const no = (row?.value as number | undefined) ?? 1;
      saved = { ...p, residentNo: no };
      await tx.objectStore('settings').put({ key: 'nextResidentNo', value: no + 1 });
    }
    await tx.objectStore('plushies').put(saved);
    await tx.objectStore('settings').put({ key: 'dirtySinceBackup', value: true });
    await tx.done;
    return saved;
  }

  /**
   * ぬいぐるみを消すと、その子の関係・写真・声・相関図の位置も消える。
   * 思い出・できごとは ほかの子の ものでもあるので のこし、その子だけ 外す。
   */
  async deletePlush(id: string): Promise<{ relations: number; media: number; voices: number; memories: number }> {
    const tx = this.db.transaction(['plushies', 'relations', 'media', 'settings', 'voices', 'memories', 'events'], 'readwrite');
    const p = await tx.objectStore('plushies').get(id);
    const rels = tx.objectStore('relations');
    const relIds = new Set([...(await rels.index('from').getAllKeys(id)), ...(await rels.index('to').getAllKeys(id))]);
    for (const k of relIds) await rels.delete(k);
    const voices = await tx.objectStore('voices').index('plushId').getAll(id);
    const mediaIds = [...(p ? [p.mainPhotoId, ...p.photoIds].filter((x): x is string => !!x) : []), ...voices.map((v) => v.mediaId)];
    for (const m of mediaIds) await tx.objectStore('media').delete(m);
    for (const v of voices) await tx.objectStore('voices').delete(v.id);
    let memories = 0;
    for (const m of await tx.objectStore('memories').getAll()) {
      if (m.plushIds.includes(id)) {
        memories++;
        await tx.objectStore('memories').put({ ...m, plushIds: m.plushIds.filter((x) => x !== id) });
      }
    }
    for (const e of await tx.objectStore('events').getAll()) {
      if (e.plushIds.includes(id)) await tx.objectStore('events').put({ ...e, plushIds: e.plushIds.filter((x) => x !== id) });
    }
    const exRow = await tx.objectStore('settings').get('drawExcluded');
    if (exRow) await tx.objectStore('settings').put({ key: 'drawExcluded', value: (exRow.value as string[]).filter((x) => x !== id) });
    await tx.objectStore('plushies').delete(id);
    const posRow = await tx.objectStore('settings').get('mapPositions');
    if (posRow) {
      const pos = posRow.value as Settings['mapPositions'];
      for (const mode of Object.keys(pos)) delete pos[mode][id];
      await tx.objectStore('settings').put({ key: 'mapPositions', value: pos });
    }
    await tx.objectStore('settings').put({ key: 'dirtySinceBackup', value: true });
    await tx.done;
    return { relations: relIds.size, media: mediaIds.length, voices: voices.length, memories };
  }

  async saveRelation(r: Relation): Promise<void> {
    const tx = this.db.transaction(['relations', 'settings'], 'readwrite');
    await tx.objectStore('relations').put(r);
    await tx.objectStore('settings').put({ key: 'dirtySinceBackup', value: true });
    await tx.done;
  }

  async saveRelations(list: Relation[]): Promise<void> {
    const tx = this.db.transaction(['relations', 'settings'], 'readwrite');
    for (const r of list) await tx.objectStore('relations').put(r);
    await tx.objectStore('settings').put({ key: 'dirtySinceBackup', value: true });
    await tx.done;
  }

  async deleteRelation(id: string): Promise<void> {
    const tx = this.db.transaction(['relations', 'settings'], 'readwrite');
    await tx.objectStore('relations').delete(id);
    await tx.objectStore('settings').put({ key: 'dirtySinceBackup', value: true });
    await tx.done;
  }

  async putMedia(m: MediaRecord): Promise<void> {
    await this.db.put('media', m);
  }

  async getMedia(id: string): Promise<MediaRecord | undefined> {
    return this.db.get('media', id);
  }

  async deleteMedia(ids: string[]): Promise<void> {
    const tx = this.db.transaction('media', 'readwrite');
    for (const id of ids) await tx.store.delete(id);
    await tx.done;
  }

  /** バックアップ用にすべて読む */
  async dumpAll(): Promise<VillageDump> {
    const [plushies, relations, media, settings, memories, events, voices, quizPlays, draws] = await Promise.all([
      this.db.getAll('plushies'),
      this.db.getAll('relations'),
      this.db.getAll('media'),
      this.db.getAll('settings'),
      this.db.getAll('memories'),
      this.db.getAll('events'),
      this.db.getAll('voices'),
      this.db.getAll('quizPlays'),
      this.db.getAll('draws'),
    ]);
    return { plushies, relations, media, settings, memories, events, voices, quizPlays, draws };
  }

  /**
   * すべてを入れかえる（復元）。1 つのトランザクションなので、途中で失敗したら元のデータが残る。
   */
  async replaceAll(data: VillageDump): Promise<void> {
    const tx = this.db.transaction([...STORES], 'readwrite');
    try {
      for (const s of STORES) await tx.objectStore(s).clear();
      for (const p of data.plushies) await tx.objectStore('plushies').put(p);
      for (const r of data.relations) await tx.objectStore('relations').put(r);
      for (const m of data.media) await tx.objectStore('media').put(m);
      for (const s of data.settings) await tx.objectStore('settings').put(s);
      for (const store of LIST_STORES) {
        const os = tx.objectStore(store) as unknown as { put: (v: unknown) => Promise<unknown> };
        for (const rec of data[store]) await os.put(rec);
      }
    } catch (e) {
      // 同期で投げられたエラーではトランザクションが自動で取り消されないので、ここで取り消す
      try {
        tx.abort();
      } catch {
        /* すでに取り消し済み */
      }
      await tx.done.catch(() => undefined);
      throw e;
    }
    await tx.done;
  }

  /** サンプルデータだけを消す（本番データは残す） */
  async clearSample(): Promise<number> {
    const tx = this.db.transaction(['plushies', 'relations', 'media', 'settings', 'memories', 'events', 'voices'], 'readwrite');
    let n = 0;
    const sampleIds = new Set<string>();
    for (const p of await tx.objectStore('plushies').getAll()) {
      if (p.isSample) {
        sampleIds.add(p.id);
        await tx.objectStore('plushies').delete(p.id);
        n++;
      }
    }
    for (const r of await tx.objectStore('relations').getAll()) {
      if (r.isSample || sampleIds.has(r.from) || sampleIds.has(r.to)) await tx.objectStore('relations').delete(r.id);
    }
    for (const v of await tx.objectStore('voices').getAll()) {
      if (v.isSample || sampleIds.has(v.plushId)) {
        await tx.objectStore('voices').delete(v.id);
        await tx.objectStore('media').delete(v.mediaId);
      }
    }
    for (const m of await tx.objectStore('memories').getAll()) {
      if (m.isSample) await tx.objectStore('memories').delete(m.id);
      else if (m.plushIds.some((x) => sampleIds.has(x))) await tx.objectStore('memories').put({ ...m, plushIds: m.plushIds.filter((x) => !sampleIds.has(x)) });
    }
    for (const e of await tx.objectStore('events').getAll()) {
      if (e.isSample) await tx.objectStore('events').delete(e.id);
      else if (e.plushIds.some((x) => sampleIds.has(x))) await tx.objectStore('events').put({ ...e, plushIds: e.plushIds.filter((x) => !sampleIds.has(x)) });
    }
    for (const key of await tx.objectStore('media').getAllKeys()) {
      const m = await tx.objectStore('media').get(key);
      if (m?.isSample) await tx.objectStore('media').delete(key);
    }
    const posRow = await tx.objectStore('settings').get('mapPositions');
    if (posRow) {
      const pos = posRow.value as Settings['mapPositions'];
      for (const mode of Object.keys(pos)) for (const id of sampleIds) delete pos[mode][id];
      await tx.objectStore('settings').put({ key: 'mapPositions', value: pos });
    }
    await tx.objectStore('settings').put({ key: 'sampleLoaded', value: false });
    await tx.done;
    return n;
  }
}
