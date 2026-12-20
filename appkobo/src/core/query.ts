// 集計・絞り込み・並べ替え（画面から独立）
import { isBuilt, isPlan, localDate } from './ops';
import type { AppRec, AppStatus, Idea, IdeaCategory, IdeaStatus, RatingKey, State } from './types';

// ---- ホーム ----

export interface Dashboard {
  built: number;
  plans: number;
  todoIdeas: number;
  doneIdeas: number;
  inbox: number;
}

export function dashboard(s: State): Dashboard {
  const apps = [...s.apps.values()];
  const ideas = [...s.ideas.values()];
  return {
    built: apps.filter(isBuilt).length,
    plans: apps.filter(isPlan).length,
    todoIdeas: ideas.filter((i) => i.status === 'todo').length,
    doneIdeas: ideas.filter((i) => i.status === 'done').length,
    inbox: s.inbox.size,
  };
}

export function ideasOf(s: State, appId: string): Idea[] {
  return [...s.ideas.values()].filter((i) => i.appId === appId);
}

/** アプリの最終更新（アプリ自身と、そのアイデアの更新のうち新しい方） */
export function lastUpdated(s: State, app: AppRec): string {
  let t = app.updatedAt;
  for (const i of s.ideas.values()) if (i.appId === app.id && i.updatedAt > t) t = i.updatedAt;
  return t;
}

export function todoCount(s: State, appId: string): number {
  let n = 0;
  for (const i of s.ideas.values()) if (i.appId === appId && i.status === 'todo') n++;
  return n;
}

// ---- アプリの一覧 ----

export type AppSort = 'updated' | 'created' | 'name' | 'todo' | 'completed';
export const APP_SORTS: { id: AppSort; label: string }[] = [
  { id: 'updated', label: '更新が新しい順' },
  { id: 'created', label: '登録が新しい順' },
  { id: 'completed', label: '完成が新しい順' },
  { id: 'todo', label: '未着手アイデアが多い順' },
  { id: 'name', label: '名前順' },
];

export interface AppFilter {
  q?: string;
  category?: string;
  status?: AppStatus | '';
  sort?: AppSort;
}

const norm = (s: string) => s.normalize('NFKC').toLowerCase();

export function filterApps(s: State, apps: AppRec[], f: AppFilter): AppRec[] {
  const q = norm(f.q ?? '').trim();
  let list = apps.filter((a) => {
    if (f.status && a.status !== f.status) return false;
    if (f.category && a.category !== f.category) return false;
    if (q && !norm([a.name, a.summary, a.category, ...a.tags].join(' ')).includes(q)) return false;
    return true;
  });
  const sort = f.sort ?? 'updated';
  const key: Record<AppSort, (a: AppRec) => string | number> = {
    updated: (a) => lastUpdated(s, a),
    created: (a) => a.createdAt,
    completed: (a) => a.completedAt ?? '',
    todo: (a) => todoCount(s, a.id),
    name: (a) => a.name,
  };
  list = [...list].sort((a, b) => {
    const x = key[sort](a);
    const y = key[sort](b);
    if (sort === 'name') return String(x).localeCompare(String(y), 'ja');
    return x < y ? 1 : x > y ? -1 : a.name.localeCompare(b.name, 'ja');
  });
  return list;
}

export function categories(s: State): string[] {
  return [...new Set([...s.apps.values()].map((a) => a.category.trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ja'));
}

export function allTags(s: State): string[] {
  const t = new Set<string>();
  for (const a of s.apps.values()) a.tags.forEach((x) => t.add(x));
  for (const i of s.ideas.values()) i.tags.forEach((x) => t.add(x));
  for (const c of s.commons.values()) c.tags.forEach((x) => t.add(x));
  return [...t].sort((a, b) => a.localeCompare(b, 'ja'));
}

// ---- アイデアの一覧（アプリ詳細・横断一覧） ----

export type IdeaSort = 'recommend' | 'want' | 'effect' | 'easy' | 'created' | 'updated' | 'done';
export const IDEA_SORTS: { id: IdeaSort; label: string }[] = [
  { id: 'recommend', label: 'おすすめ順（星の合計）' },
  { id: 'want', label: 'やりたい度が高い順' },
  { id: 'effect', label: '効果が高い順' },
  { id: 'easy', label: 'お手軽な順' },
  { id: 'created', label: '登録が新しい順' },
  { id: 'updated', label: '更新が新しい順' },
  { id: 'done', label: '完了日が新しい順' },
];

export interface IdeaFilter {
  q?: string;
  appId?: string;
  category?: IdeaCategory | '' | 'none';
  status?: IdeaStatus | '';
  /** 完了も表示する（status 指定がないとき） */
  showDone?: boolean;
  /** 星の最低（0 は指定なし。'none' は未評価だけ） */
  min?: Partial<Record<RatingKey, number | 'none'>>;
  tag?: string;
  /** 登録日の範囲（YYYY-MM-DD） */
  from?: string;
  to?: string;
  sort?: IdeaSort;
}

const stars = (v: number | null) => v ?? 0;

export function filterIdeas(ideas: Idea[], f: IdeaFilter): Idea[] {
  const q = norm(f.q ?? '').trim();
  const list = ideas.filter((i) => {
    if (f.appId && i.appId !== f.appId) return false;
    if (f.status) {
      if (i.status !== f.status) return false;
    } else if (!f.showDone && i.status === 'done') return false;
    if (f.category === 'none' ? i.category !== null : f.category && i.category !== f.category) return false;
    for (const k of ['want', 'effect', 'easy'] as const) {
      const m = f.min?.[k];
      if (m === 'none' ? i[k] !== null : m && stars(i[k]) < m) return false;
    }
    if (f.tag && !i.tags.includes(f.tag)) return false;
    const d = localDate(i.createdAt);
    if (f.from && d < f.from) return false;
    if (f.to && d > f.to) return false;
    if (q && !norm([i.title, i.detail, ...i.tags].join(' ')).includes(q)) return false;
    return true;
  });
  return sortIdeas(list, f.sort ?? 'recommend');
}

export function sortIdeas(list: Idea[], sort: IdeaSort): Idea[] {
  const score = (i: Idea): (string | number)[] => {
    switch (sort) {
      case 'recommend': return [stars(i.want) + stars(i.effect) + stars(i.easy), stars(i.want), i.createdAt];
      case 'want': case 'effect': case 'easy': return [stars(i[sort]), stars(i.want) + stars(i.effect) + stars(i.easy), i.createdAt];
      case 'created': return [i.createdAt];
      case 'updated': return [i.updatedAt];
      case 'done': return [i.doneAt ?? '', i.updatedAt];
    }
  };
  return [...list].sort((a, b) => {
    const x = score(a);
    const y = score(b);
    for (let k = 0; k < x.length; k++) if (x[k] !== y[k]) return x[k] < y[k] ? 1 : -1;
    return a.title.localeCompare(b.title, 'ja');
  });
}

// ---- 開発実績 ----

export interface Stats {
  built: number;
  plans: number;
  doneIdeas: number;
  /** その年の 月別（1〜12月）の 完成アプリ数・改修完了数 */
  monthlyApps: number[];
  monthlyIdeas: number[];
  yearApps: number;
  yearIdeas: number;
  /** データのある年（新しい順。今年は必ず含む） */
  years: number[];
  recentApps: AppRec[];
  recentIdeas: Idea[];
}

export function stats(s: State, year: number, thisYear: number): Stats {
  const apps = [...s.apps.values()];
  const ideas = [...s.ideas.values()];
  const built = apps.filter((a) => a.status === 'done' && a.completedAt);
  const done = ideas.filter((i) => i.status === 'done' && i.doneAt);
  const monthlyApps = Array<number>(12).fill(0);
  const monthlyIdeas = Array<number>(12).fill(0);
  const years = new Set<number>([thisYear]);
  for (const a of built) {
    const y = Number(a.completedAt!.slice(0, 4));
    years.add(y);
    if (y === year) monthlyApps[Number(a.completedAt!.slice(5, 7)) - 1]++;
  }
  for (const i of done) {
    const y = Number(i.doneAt!.slice(0, 4));
    years.add(y);
    if (y === year) monthlyIdeas[Number(i.doneAt!.slice(5, 7)) - 1]++;
  }
  return {
    built: apps.filter(isBuilt).length,
    plans: apps.filter(isPlan).length,
    doneIdeas: ideas.filter((i) => i.status === 'done').length,
    monthlyApps,
    monthlyIdeas,
    yearApps: monthlyApps.reduce((a, b) => a + b, 0),
    yearIdeas: monthlyIdeas.reduce((a, b) => a + b, 0),
    years: [...years].sort((a, b) => b - a),
    recentApps: [...built].sort((a, b) => (b.completedAt! > a.completedAt! ? 1 : b.completedAt! < a.completedAt! ? -1 : 0)).slice(0, 5),
    recentIdeas: [...done].sort((a, b) => (b.doneAt! + b.updatedAt > a.doneAt! + a.updatedAt ? 1 : -1)).slice(0, 8),
  };
}
