// IndexedDB の保存（画面に依存しない）。ストアを足すときは DB_VERSION を上げて upgrade に書く
import { openDB, type IDBPDatabase, type DBSchema } from 'idb';
import { DEFAULT_SETTINGS, type CareLog, type Clothing, type Draw, type Newspaper, type Room, type Story, type MediaRecord, type Memory, type Plush, type QuizPlay, type Relation, type Settings, type VillageEvent, type Voice } from './types';

export const DB_NAME = 'nuigurumi-mura';
export const DB_VERSION = 3;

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
  rooms: { key: string; value: Room };
  clothes: { key: string; value: Clothing };
  careLogs: { key: string; value: CareLog };
  stories: { key: string; value: Story };
  papers: { key: string; value: Newspaper };
}

/** フェーズ2・3で足した、id で引くだけのストア */
export interface ListRecords {
  memories: Memory;
  events: VillageEvent;
  voices: Voice;
  quizPlays: QuizPlay;
  draws: Draw;
  rooms: Room;
  clothes: Clothing;
  careLogs: CareLog;
  stories: Story;
  papers: Newspaper;
}
export type ListStore = keyof ListRecords;
export const LIST_STORES = ['memories', 'events', 'voices', 'quizPlays', 'draws', 'rooms', 'clothes', 'careLogs', 'stories', 'papers'] as const;
/** バックアップを すすめる 変更に 数えない ストア（あそびの きろく・まいにち 作る 新聞） */
const QUIET_STORES: ListStore[] = ['quizPlays', 'draws', 'papers'];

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
      if (oldVersion < 3) {
        // フェーズ3：おへや・ようふく・おせわ・ものがたり・新聞（いまの データは そのまま）
        for (const s of ['rooms', 'clothes', 'careLogs', 'stories', 'papers'] as const) db.createObjectStore(s, { keyPath: 'id' });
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

export type Lists = { [S in ListStore]: ListRecords[S][] };

export interface LoadedVillage extends Lists {
  plushies: Plush[];
  relations: Relation[];
  settings: Settings;
}

/** DB の中身ぜんぶ（バックアップ・復元用） */
export interface VillageDump extends Lists {
  plushies: Plush[];
  relations: Relation[];
  media: MediaRecord[];
  settings: { key: string; value: unknown }[];
}

/** 空の リスト（テスト・古い バックアップ用） */
export function emptyLists(): Lists {
  return Object.fromEntries(LIST_STORES.map((s) => [s, []])) as unknown as Lists;
}

/** id の ならびから 1 つ 外す（なかったら そのまま） */
const without = (ids: string[], id: string) => ids.filter((x) => x !== id);

export class Repo {
  constructor(readonly db: VillageDB) {}

  static async open(name?: string) {
    return new Repo(await openVillageDB(name));
  }

  async loadAll(): Promise<LoadedVillage> {
    const [plushies, relations, settings, lists] = await Promise.all([this.db.getAll('plushies'), this.db.getAll('relations'), this.getSettings(), this.getLists()]);
    return { plushies, relations, settings, ...lists };
  }

  private async getLists(): Promise<Lists> {
    const all = await Promise.all(LIST_STORES.map((s) => this.db.getAll(s)));
    return Object.fromEntries(LIST_STORES.map((s, i) => [s, all[i]])) as unknown as Lists;
  }

  /** 思い出・声などを 1 つ保存（新しい media があれば 同じトランザクションで） */
  async putRecord<S extends ListStore>(store: S, rec: ListRecords[S], media: MediaRecord[] = [], removedMedia: string[] = []): Promise<void> {
    const tx = this.db.transaction([store, 'media', 'settings'], 'readwrite');
    for (const m of media) await tx.objectStore('media').put(m);
    await (tx.objectStore(store) as unknown as { put: (v: unknown) => Promise<unknown> }).put(rec);
    for (const id of removedMedia) await tx.objectStore('media').delete(id);
    if (!QUIET_STORES.includes(store)) await tx.objectStore('settings').put({ key: 'dirtySinceBackup', value: true });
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
   * ぬいぐるみを消すと、その子の関係・写真・声・相関図の位置・おへやの いばしょも消える。
   * 思い出・できごと・ようふく・おせわ・ものがたり・新聞は ほかの子の ものでもあるので のこし、その子だけ 外す。
   */
  async deletePlush(id: string): Promise<{ relations: number; media: number; voices: number; memories: number }> {
    const tx = this.db.transaction(['plushies', 'relations', 'media', 'settings', 'voices', 'memories', 'events', 'rooms', 'clothes', 'careLogs', 'stories', 'papers'], 'readwrite');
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
        await tx.objectStore('memories').put({ ...m, plushIds: without(m.plushIds, id) });
      }
    }
    for (const e of await tx.objectStore('events').getAll()) {
      if (e.plushIds.includes(id)) await tx.objectStore('events').put({ ...e, plushIds: without(e.plushIds, id) });
    }
    for (const r of await tx.objectStore('rooms').getAll()) {
      if (r.items.some((it) => it.kind === 'plush' && it.ref === id)) await tx.objectStore('rooms').put({ ...r, items: r.items.filter((it) => !(it.kind === 'plush' && it.ref === id)) });
    }
    for (const c of await tx.objectStore('clothes').getAll()) {
      if (c.ownerId === id || c.wearableIds.includes(id)) await tx.objectStore('clothes').put({ ...c, ownerId: c.ownerId === id ? null : c.ownerId, wearableIds: without(c.wearableIds, id) });
    }
    for (const c of await tx.objectStore('careLogs').getAll()) {
      if (c.plushIds.includes(id)) await tx.objectStore('careLogs').put({ ...c, plushIds: without(c.plushIds, id) });
    }
    for (const s of await tx.objectStore('stories').getAll()) {
      if (s.castIds.includes(id)) await tx.objectStore('stories').put({ ...s, castIds: without(s.castIds, id), parts: s.parts.map((pt) => ({ ...pt, plushIds: without(pt.plushIds, id) })) });
    }
    for (const n of await tx.objectStore('papers').getAll()) {
      if (n.articles.some((a) => a.plushIds.includes(id))) await tx.objectStore('papers').put({ ...n, articles: n.articles.map((a) => ({ ...a, plushIds: without(a.plushIds, id), photoId: a.photoId && mediaIds.includes(a.photoId) ? undefined : a.photoId })) });
    }
    const exRow = await tx.objectStore('settings').get('drawExcluded');
    if (exRow) await tx.objectStore('settings').put({ key: 'drawExcluded', value: without(exRow.value as string[], id) });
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
    const [plushies, relations, media, settings, lists] = await Promise.all([this.db.getAll('plushies'), this.db.getAll('relations'), this.db.getAll('media'), this.db.getAll('settings'), this.getLists()]);
    return { plushies, relations, media, settings, ...lists };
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
        for (const rec of data[store] ?? []) await os.put(rec);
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

  /** サンプルデータだけを消す（本番データは残す）。サンプルの子が 出てくる ものがたり・新聞も 消す */
  async clearSample(): Promise<number> {
    const tx = this.db.transaction([...STORES], 'readwrite');
    let n = 0;
    const sampleIds = new Set<string>();
    for (const p of await tx.objectStore('plushies').getAll()) {
      if (p.isSample) {
        sampleIds.add(p.id);
        await tx.objectStore('plushies').delete(p.id);
        n++;
      }
    }
    const keep = (ids: string[]) => ids.filter((x) => !sampleIds.has(x));
    const touches = (ids: string[]) => ids.some((x) => sampleIds.has(x));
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
      else if (touches(m.plushIds)) await tx.objectStore('memories').put({ ...m, plushIds: keep(m.plushIds) });
    }
    for (const e of await tx.objectStore('events').getAll()) {
      if (e.isSample) await tx.objectStore('events').delete(e.id);
      else if (touches(e.plushIds)) await tx.objectStore('events').put({ ...e, plushIds: keep(e.plushIds) });
    }
    for (const r of await tx.objectStore('rooms').getAll()) {
      if (r.isSample) await tx.objectStore('rooms').delete(r.id);
      else if (r.items.some((it) => it.kind === 'plush' && sampleIds.has(it.ref))) await tx.objectStore('rooms').put({ ...r, items: r.items.filter((it) => !(it.kind === 'plush' && sampleIds.has(it.ref))) });
    }
    for (const c of await tx.objectStore('clothes').getAll()) {
      if (c.isSample) await tx.objectStore('clothes').delete(c.id);
      else if ((c.ownerId && sampleIds.has(c.ownerId)) || touches(c.wearableIds)) await tx.objectStore('clothes').put({ ...c, ownerId: c.ownerId && sampleIds.has(c.ownerId) ? null : c.ownerId, wearableIds: keep(c.wearableIds) });
    }
    for (const c of await tx.objectStore('careLogs').getAll()) {
      if (c.isSample) await tx.objectStore('careLogs').delete(c.id);
      else if (touches(c.plushIds)) await tx.objectStore('careLogs').put({ ...c, plushIds: keep(c.plushIds) });
    }
    // サンプルの子の 名前が 文に 入っているので、まるごと 消す
    for (const s of await tx.objectStore('stories').getAll()) {
      if (s.isSample || touches(s.castIds)) await tx.objectStore('stories').delete(s.id);
    }
    for (const p of await tx.objectStore('papers').getAll()) {
      if (p.articles.some((a) => touches(a.plushIds))) await tx.objectStore('papers').delete(p.id);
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
    const exRow = await tx.objectStore('settings').get('drawExcluded');
    if (exRow) await tx.objectStore('settings').put({ key: 'drawExcluded', value: keep(exRow.value as string[]) });
    await tx.objectStore('settings').put({ key: 'sampleLoaded', value: false });
    await tx.done;
    return n;
  }
}
