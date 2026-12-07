// 村ストア：画面はここだけを通してデータにふれる
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Repo, isQuotaError, type ListRecords, type ListStore } from '../data/db';
import { DEFAULT_SETTINGS, newId, type Draw, type MediaRecord, type Memory, type Plush, type QuizPlay, type Relation, type Settings, type VillageEvent, type Voice } from '../data/types';
import { buildBackup, parseBackup, type ParsedBackup } from '../data/backup';
import { buildSample } from '../data/sample';
import { hasRoomFor, requestPersist } from '../data/media';

export interface Toast {
  id: number;
  text: string;
  kind: 'info' | 'error';
}

interface Village {
  ready: boolean;
  fatal: string | null;
  plushies: Plush[];
  relations: Relation[];
  settings: Settings;
  memories: Memory[];
  events: VillageEvent[];
  voices: Voice[];
  quizPlays: QuizPlay[];
  draws: Draw[];
  byId: Map<string, Plush>;
  nameOf: (id: string) => string;
  /** 保存。新しい子なら住人番号がつく。newMedia は先に保存し、removedMedia は後で消す */
  savePlush: (p: Plush, newMedia?: MediaRecord[], removedMedia?: string[]) => Promise<Plush>;
  deletePlush: (id: string) => Promise<void>;
  /** 思い出・声などを保存。newMedia も いっしょに 保存し、removedMedia は消す */
  saveRecord: <S extends ListStore>(store: S, rec: ListRecords[S], newMedia?: MediaRecord[], removedMedia?: string[]) => Promise<void>;
  deleteRecord: (store: ListStore, id: string, mediaIds?: string[]) => Promise<void>;
  saveRelation: (r: Relation) => Promise<void>;
  saveRelations: (r: Relation[]) => Promise<void>;
  deleteRelation: (id: string) => Promise<void>;
  patchSettings: (p: Partial<Settings>) => Promise<void>;
  loadSample: () => Promise<number>;
  clearSample: () => Promise<number>;
  exportBackup: () => Promise<Uint8Array>;
  markBackedUp: () => Promise<void>;
  readBackup: (bytes: Uint8Array) => Promise<ParsedBackup>;
  restoreBackup: (parsed: ParsedBackup) => Promise<void>;
  getMedia: (id: string) => Promise<MediaRecord | undefined>;
  toasts: Toast[];
  toast: (text: string, kind?: Toast['kind']) => void;
}

const Ctx = createContext<Village | null>(null);

export function useVillage(): Village {
  const v = useContext(Ctx);
  if (!v) throw new Error('VillageProvider がありません');
  return v;
}

/** 保存の失敗を、子どもにも分かることばにする */
export function friendlyError(e: unknown): string {
  if (isQuotaError(e)) return 'ほぞんする ばしょが いっぱいです。いらない しゃしんを へらすか、バックアップを とってから 古い データを けしてね';
  const msg = (e as Error)?.message;
  return msg && /[ぁ-ん]/.test(msg) ? msg : 'うまく ほぞん できませんでした。もういちど ためしてね';
}

export function VillageProvider({ children, dbName }: { children: ReactNode; dbName?: string }) {
  const repoRef = useRef<Repo | null>(null);
  const [ready, setReady] = useState(false);
  const [fatal, setFatal] = useState<string | null>(null);
  const [plushies, setPlushies] = useState<Plush[]>([]);
  const [relations, setRelations] = useState<Relation[]>([]);
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [memories, setMemories] = useState<Memory[]>([]);
  const [events, setEvents] = useState<VillageEvent[]>([]);
  const [voices, setVoices] = useState<Voice[]>([]);
  const [quizPlays, setQuizPlays] = useState<QuizPlay[]>([]);
  const [draws, setDraws] = useState<Draw[]>([]);
  const [toasts, setToasts] = useState<Toast[]>([]);

  const toast = useCallback((text: string, kind: Toast['kind'] = 'info') => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, text, kind }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), kind === 'error' ? 6000 : 3000);
  }, []);

  const reload = useCallback(async () => {
    const all = await repoRef.current!.loadAll();
    setPlushies(all.plushies);
    setRelations(all.relations);
    setSettings(all.settings);
    setMemories(all.memories);
    setEvents(all.events);
    setVoices(all.voices);
    setQuizPlays(all.quizPlays);
    setDraws(all.draws);
  }, []);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        if (typeof indexedDB === 'undefined') throw new Error('このブラウザでは データを ほぞん できません');
        repoRef.current = await Repo.open(dbName);
        await reload();
        if (alive) setReady(true);
        void requestPersist();
      } catch (e) {
        console.error(e);
        if (alive) setFatal('データを ひらけませんでした。プライベートブラウズを やめるか、ほかの ブラウザで ためしてね');
      }
    })();
    return () => {
      alive = false;
    };
  }, [dbName, reload]);

  const repo = () => repoRef.current!;

  // 写真を 読む 関数は かわらないように（画面の effect が 何回も 走らないように）
  const getMedia = useCallback((id: string) => repoRef.current!.getMedia(id), []);

  const byId = useMemo(() => new Map(plushies.map((p) => [p.id, p])), [plushies]);
  const nameOf = useCallback((id: string) => byId.get(id)?.name ?? '（いない子）', [byId]);

  const value: Village = {
    ready,
    fatal,
    plushies,
    relations,
    settings,
    memories,
    events,
    voices,
    quizPlays,
    draws,
    byId,
    nameOf,
    toasts,
    toast,
    async savePlush(p, newMedia = [], removedMedia = []) {
      const bytes = newMedia.reduce((s, m) => s + m.blob.size + (m.thumb?.size ?? 0), 0);
      if (bytes && (await hasRoomFor(bytes)) === false) throw new Error(friendlyError({ name: 'QuotaExceededError' }));
      for (const m of newMedia) await repo().putMedia(m);
      const saved = await repo().savePlush({ ...p, updatedAt: new Date().toISOString() });
      if (removedMedia.length) await repo().deleteMedia(removedMedia);
      await reload();
      return saved;
    },
    async deletePlush(id) {
      await repo().deletePlush(id);
      await reload();
    },
    async saveRecord(store, rec, newMedia = [], removedMedia = []) {
      const bytes = newMedia.reduce((s, m) => s + m.blob.size + (m.thumb?.size ?? 0), 0);
      if (bytes && (await hasRoomFor(bytes)) === false) throw new Error(friendlyError({ name: 'QuotaExceededError' }));
      await repo().putRecord(store, rec, newMedia, removedMedia);
      await reload();
    },
    async deleteRecord(store, id, mediaIds = []) {
      await repo().deleteRecord(store, id, mediaIds);
      await reload();
    },
    async saveRelation(r) {
      await repo().saveRelation(r);
      await reload();
    },
    async saveRelations(list) {
      await repo().saveRelations(list);
      await reload();
    },
    async deleteRelation(id) {
      await repo().deleteRelation(id);
      await reload();
    },
    async patchSettings(p) {
      setSettings((s) => ({ ...s, ...p }));
      await repo().patchSettings(p);
    },
    async loadSample() {
      const all = await repo().loadAll();
      if (all.plushies.some((p) => p.isSample)) return 0;
      const s = buildSample(all.settings.nextResidentNo);
      const dump = await repo().dumpAll();
      await repo().replaceAll({
        plushies: [...dump.plushies, ...s.plushies],
        relations: [...dump.relations, ...s.relations],
        media: [...dump.media, ...s.media],
        memories: [...dump.memories, ...s.memories],
        events: [...dump.events, ...s.events],
        voices: dump.voices,
        quizPlays: dump.quizPlays,
        draws: dump.draws,
        settings: [
          ...dump.settings.filter((x) => x.key !== 'nextResidentNo' && x.key !== 'sampleLoaded'),
          { key: 'nextResidentNo', value: all.settings.nextResidentNo + s.plushies.length },
          { key: 'sampleLoaded', value: true },
        ],
      });
      await reload();
      return s.plushies.length;
    },
    async clearSample() {
      const n = await repo().clearSample();
      await reload();
      return n;
    },
    async exportBackup() {
      return buildBackup(await repo().dumpAll());
    },
    async markBackedUp() {
      const now = new Date().toISOString();
      await repo().patchSettings({ lastBackupAt: now, dirtySinceBackup: false });
      setSettings((s) => ({ ...s, lastBackupAt: now, dirtySinceBackup: false }));
    },
    readBackup: (bytes) => parseBackup(bytes),
    async restoreBackup(parsed) {
      const keep = settings.lastBackupAt;
      await repo().replaceAll({
        ...parsed.data,
        settings: [...parsed.data.settings.filter((s) => s.key !== 'lastBackupAt' && s.key !== 'dirtySinceBackup'), { key: 'lastBackupAt', value: keep }, { key: 'dirtySinceBackup', value: false }],
      });
      await reload();
    },
    getMedia,
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

// ── 写真の URL（Blob → object URL）をおぼえておく ──
const urlCache = new Map<string, string>();
const pending = new Map<string, Promise<string | null>>();

export function photoUrlKey(id: string, thumb: boolean) {
  return `${id}:${thumb ? 't' : 'f'}`;
}

/** フックでない ところ（地図の ピンなど）で 写真の URL を 読む */
export function loadPhotoUrl(getMedia: (id: string) => Promise<MediaRecord | undefined>, id: string, thumb = true): Promise<string | null> {
  const key = photoUrlKey(id, thumb);
  const hit = urlCache.get(key);
  if (hit) return Promise.resolve(hit);
  let p = pending.get(key);
  if (!p) {
    p = getMedia(id).then((m) => {
      if (!m) return null;
      const u = URL.createObjectURL(thumb ? m.thumb ?? m.blob : m.blob);
      urlCache.set(key, u);
      return u;
    });
    pending.set(key, p);
    p.finally(() => pending.delete(key));
  }
  return p;
}

export function usePhotoUrl(id: string | null | undefined, thumb = true): string | null {
  const { getMedia, ready } = useVillage();
  const key = id ? photoUrlKey(id, thumb) : '';
  const [url, setUrl] = useState<string | null>(() => (key ? urlCache.get(key) ?? null : null));
  useEffect(() => {
    if (!id || !ready) {
      setUrl(null);
      return;
    }
    const hit = urlCache.get(key);
    if (hit) {
      setUrl(hit);
      return;
    }
    let alive = true;
    let p = pending.get(key);
    if (!p) {
      p = getMedia(id).then((m) => {
        if (!m) return null;
        const u = URL.createObjectURL(thumb ? m.thumb ?? m.blob : m.blob);
        urlCache.set(key, u);
        return u;
      });
      pending.set(key, p);
      p.finally(() => pending.delete(key));
    }
    p.then((u) => alive && setUrl(u));
    return () => {
      alive = false;
    };
  }, [id, key, thumb, getMedia, ready]);
  return url;
}

/** まだ保存していない写真（へんしゅう中）用 */
export function useBlobUrl(blob: Blob | null | undefined): string | null {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!blob) {
      setUrl(null);
      return;
    }
    const u = URL.createObjectURL(blob);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [blob]);
  return url;
}

export function newRelation(from: string, to: string, type: Relation['type'], source: Relation['source'] = 'manual', label?: string): Relation {
  return { id: newId(), from, to, type, label: label?.trim() || undefined, source, createdAt: new Date().toISOString() };
}
