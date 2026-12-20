// データの変更（画面から独立した純粋な関数）。どの関数も「保存すべき記録の一覧（Rec[]）」を返す。
import type { AppRec, AppStatus, CommonIdea, Idea, ImageMeta, InboxItem, Kind, KindMap, Rec, State } from './types';

// ---- 時計と ID（テストで差しかえられるように） ----
let nowFn = () => new Date();
export function setNow(fn: () => Date) {
  nowFn = fn;
}
export const nowIso = () => nowFn().toISOString();
/** 端末の日付（YYYY-MM-DD） */
export function today(): string {
  const d = nowFn();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
/** ISO の日時 → 端末の日付（YYYY-MM-DD） */
export function localDate(iso: string): string {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
export const newId = () => crypto.randomUUID();

export function rec<K extends Kind>(kind: K, data: KindMap[K], deleted = false): Rec<K> {
  return { id: data.id, kind, data, deleted, updatedAt: data.updatedAt };
}
const del = <K extends Kind>(kind: K, data: KindMap[K]): Rec<K> => rec(kind, { ...data, updatedAt: nowIso() }, true);

const clean = (s: unknown) => (typeof s === 'string' ? s.trim() : '');
const uniq = (xs: string[]) => [...new Set(xs.map((x) => x.trim()).filter(Boolean))];

// ---- アプリ ----

export function newApp(name: string, patch: Partial<AppRec> = {}): AppRec {
  const t = nowIso();
  const n = clean(name);
  if (!n) throw new Error('アプリ名を入れてください');
  return {
    id: newId(), createdAt: t, updatedAt: t,
    name: n, status: 'idea', prevStatus: null, emoji: null, iconImage: null, color: null, screenshots: [],
    summary: '', concept: '', features: '', references: '', category: '', tags: [],
    publicUrl: '', repoUrl: '', tech: '', specUrl: '', memo: '', completedAt: null,
    ...patch,
    ...(patch.name !== undefined ? { name: n } : {}),
  };
}

/**
 * アプリを更新する。ステータスを「制作済み」にしたら完成日を今日に（未設定のとき）。
 * アイデア・メモ・画像は アプリの ID で つながっているので、ステータスが変わっても そのまま引き継がれる。
 */
export function updateApp(app: AppRec, patch: Partial<AppRec>): AppRec {
  const next: AppRec = { ...app, ...patch, id: app.id, createdAt: app.createdAt, updatedAt: nowIso() };
  if (patch.name !== undefined) {
    next.name = clean(patch.name);
    if (!next.name) throw new Error('アプリ名を入れてください');
  }
  next.tags = uniq(next.tags);
  if (patch.status && patch.status !== app.status) {
    if (patch.status === 'done' && !next.completedAt) next.completedAt = today();
    if (patch.status === 'archived') next.prevStatus = app.status;
    else next.prevStatus = null;
  }
  return next;
}

export const archiveApp = (app: AppRec) => updateApp(app, { status: 'archived' });
/** アーカイブから もとの ステータスに もどす */
export const restoreApp = (app: AppRec) => updateApp(app, { status: app.prevStatus && app.prevStatus !== 'archived' ? app.prevStatus : 'idea' });

/** アプリを削除（そのアプリの改修アイデアも削除） */
export function deleteApp(s: State, appId: string): Rec[] {
  const app = s.apps.get(appId);
  if (!app) return [];
  return [del('app', app), ...[...s.ideas.values()].filter((i) => i.appId === appId).map((i) => del('idea', i))];
}

export const isBuilt = (a: AppRec) => a.status === 'done';
/** 新規構想（まだ完成していない・アーカイブでない） */
export const isPlan = (a: AppRec) => a.status === 'idea' || a.status === 'design' || a.status === 'dev' || a.status === 'hold';

// ---- 改修アイデア ----

export function newIdea(appId: string, title: string, patch: Partial<Idea> = {}): Idea {
  const t = nowIso();
  const n = clean(title);
  if (!n) throw new Error('タイトルを入れてください');
  const idea: Idea = {
    id: newId(), createdAt: t, updatedAt: t, appId, commonId: null,
    title: n, detail: '', category: null, want: null, effect: null, easy: null, status: 'todo',
    refUrls: [], images: [], tags: [], doneAt: null, fromInbox: null,
    ...patch,
  };
  idea.title = n;
  if (idea.status === 'done' && !idea.doneAt) idea.doneAt = today();
  return idea;
}

/** アイデアを更新。完了にしたら完了日を今日に、完了から戻したら（再開）完了日を消す */
export function updateIdea(idea: Idea, patch: Partial<Idea>): Idea {
  const next: Idea = { ...idea, ...patch, id: idea.id, createdAt: idea.createdAt, updatedAt: nowIso() };
  if (patch.title !== undefined) {
    next.title = clean(patch.title);
    if (!next.title) throw new Error('タイトルを入れてください');
  }
  next.tags = uniq(next.tags);
  next.refUrls = uniq(next.refUrls);
  if (patch.status && patch.status !== idea.status) {
    if (patch.status === 'done') next.doneAt = patch.doneAt ?? (idea.doneAt || today());
    else next.doneAt = null;
  }
  return next;
}

export const deleteIdea = (idea: Idea): Rec => del('idea', idea);

// ---- 共通アイデア ----

/** 共通アイデアから アプリごとの アイデアへ うつす項目（進み具合・完了日は うつさない） */
const SHARED = ['title', 'detail', 'category', 'want', 'effect', 'easy', 'refUrls', 'tags'] as const;
function sharedOf(c: CommonIdea): Partial<Idea> {
  const o: Partial<Idea> = {};
  for (const k of SHARED) (o as Record<string, unknown>)[k] = Array.isArray(c[k]) ? [...(c[k] as string[])] : c[k];
  return o;
}

export function newCommon(title: string, patch: Partial<CommonIdea> = {}): CommonIdea {
  const t = nowIso();
  const n = clean(title);
  if (!n) throw new Error('タイトルを入れてください');
  return {
    id: newId(), createdAt: t, updatedAt: t, detail: '', category: null, want: null, effect: null, easy: null,
    refUrls: [], tags: [], fromInbox: null, ...patch, title: n,
  };
}

/** 共通アイデアを アプリに紐づける（すでに紐づいている アプリは そのまま） */
export function linkCommon(s: State, common: CommonIdea, appIds: string[]): Rec[] {
  const linked = new Set([...s.ideas.values()].filter((i) => i.commonId === common.id).map((i) => i.appId));
  return uniq(appIds).filter((a) => !linked.has(a) && s.apps.has(a)).map((appId) =>
    rec('idea', newIdea(appId, common.title, { ...sharedOf(common), commonId: common.id, createdAt: common.createdAt, fromInbox: common.fromInbox })));
}

/** 共通アイデアを更新（紐づく各アプリのアイデアの タイトル・説明・評価なども そろえる。進み具合は変えない） */
export function updateCommon(s: State, common: CommonIdea, patch: Partial<CommonIdea>): Rec[] {
  const next: CommonIdea = { ...common, ...patch, id: common.id, createdAt: common.createdAt, updatedAt: nowIso() };
  if (patch.title !== undefined) {
    next.title = clean(patch.title);
    if (!next.title) throw new Error('タイトルを入れてください');
  }
  next.tags = uniq(next.tags);
  next.refUrls = uniq(next.refUrls);
  const ideas = [...s.ideas.values()].filter((i) => i.commonId === common.id).map((i) => rec('idea', { ...i, ...sharedOf(next), updatedAt: next.updatedAt }));
  return [rec('common', next), ...ideas];
}

/** 共通アイデアの紐づけを外す（そのアプリの分の アイデアを削除） */
export function unlinkCommon(s: State, commonId: string, appId: string): Rec[] {
  return [...s.ideas.values()].filter((i) => i.commonId === commonId && i.appId === appId).map((i) => del('idea', i));
}

/** 共通アイデアを削除（紐づく各アプリの分も削除） */
export function deleteCommon(s: State, commonId: string): Rec[] {
  const c = s.commons.get(commonId);
  if (!c) return [];
  return [del('common', c), ...[...s.ideas.values()].filter((i) => i.commonId === commonId).map((i) => del('idea', i))];
}

// ---- 受信箱 ----

export function newInbox(title: string, memo = ''): InboxItem {
  const t = nowIso();
  const n = clean(title);
  if (!n) throw new Error('ひとことで いいので 入れてください');
  return { id: newId(), createdAt: t, updatedAt: t, title: n, memo: memo.trim() };
}

/** 既存アプリの改修アイデアに振り分ける（メモと登録日時を引き継ぐ） */
export function inboxToIdea(item: InboxItem, appId: string, patch: Partial<Idea> = {}): Rec[] {
  const idea = newIdea(appId, patch.title ?? item.title, { detail: item.memo, ...patch, createdAt: item.createdAt, fromInbox: item.id });
  return [rec('idea', idea), del('inbox', item)];
}

/** 新規アプリの構想に変換する（メモと登録日時を引き継ぐ） */
export function inboxToApp(item: InboxItem, patch: Partial<AppRec> = {}): Rec[] {
  const app = newApp(patch.name ?? item.title, { memo: item.memo, ...patch, createdAt: item.createdAt });
  return [rec('app', app), del('inbox', item)];
}

/** 複数アプリの共通アイデアにする */
export function inboxToCommon(s: State, item: InboxItem, appIds: string[], patch: Partial<CommonIdea> = {}): Rec[] {
  const common = newCommon(patch.title ?? item.title, { detail: item.memo, ...patch, createdAt: item.createdAt, fromInbox: item.id });
  return [rec('common', common), ...linkCommon(s, common, appIds), del('inbox', item)];
}

export const deleteInbox = (item: InboxItem): Rec => del('inbox', item);
export const updateInbox = (item: InboxItem, patch: Partial<InboxItem>): InboxItem => {
  const next = { ...item, ...patch, id: item.id, createdAt: item.createdAt, updatedAt: nowIso() };
  next.title = clean(next.title);
  if (!next.title) throw new Error('ひとことで いいので 入れてください');
  return next;
};

// ---- 画像 ----

export function newImageMeta(mime: string, width: number, height: number, size: number): ImageMeta {
  const t = nowIso();
  return { id: newId(), createdAt: t, updatedAt: t, mime, width, height, size };
}

// ---- 状態への反映 ----

const MAPS: Record<Kind, keyof State> = { app: 'apps', idea: 'ideas', common: 'commons', inbox: 'inbox', image: 'images' };

/** 記録を状態に反映した新しい状態（変更のあった表だけ作り直す） */
export function applyRecs(s: State, recs: Rec[]): State {
  const next = { ...s };
  const touched = new Set<keyof State>();
  for (const r of recs) {
    const key = MAPS[r.kind];
    if (!touched.has(key)) {
      (next as Record<string, unknown>)[key] = new Map(s[key] as Map<string, unknown>);
      touched.add(key);
    }
    const m = next[key] as Map<string, unknown>;
    if (r.deleted) m.delete(r.id);
    else m.set(r.id, r.data);
  }
  return next;
}

/** 状態を 全部の記録に（バックアップ用） */
export function allRecs(s: State): Rec[] {
  return [
    ...[...s.apps.values()].map((d) => rec('app', d)),
    ...[...s.ideas.values()].map((d) => rec('idea', d)),
    ...[...s.commons.values()].map((d) => rec('common', d)),
    ...[...s.inbox.values()].map((d) => rec('inbox', d)),
    ...[...s.images.values()].map((d) => rec('image', d)),
  ];
}

export const statusIs = (s: AppStatus) => (a: AppRec) => a.status === s;
