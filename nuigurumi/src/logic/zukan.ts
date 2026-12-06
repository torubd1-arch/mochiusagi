// ずかんの並べ替え・しぼりこみ
import type { Plush } from '../data/types';
import { monthDayKey, sortKey } from './fuzzyDate';

export type SortMode = 'welcome' | 'newest' | 'name' | 'birthday';

export const SORT_LABELS: Record<SortMode, string> = {
  welcome: 'おむかえじゅん',
  newest: '新しいじゅん',
  name: '名前じゅん',
  birthday: 'たんじょう日じゅん',
};

export interface ZukanFilter {
  query?: string;
  species?: string; // '' はすべて
  group?: string;
  favoriteOnly?: boolean;
}

const collator = new Intl.Collator('ja', { sensitivity: 'base', numeric: true });

/** かな・カナを同じに見る（検索用） */
export function normalizeKana(s: string): string {
  return s
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
}

export function filterPlushies(list: Plush[], f: ZukanFilter): Plush[] {
  const q = normalizeKana((f.query ?? '').trim());
  return list.filter((p) => {
    if (f.favoriteOnly && !p.favorite) return false;
    if (f.species && p.species !== f.species) return false;
    if (f.group && !p.groups.includes(f.group)) return false;
    if (q) {
      const hay = normalizeKana([p.name, p.nickname, p.species, ...p.groups].join(' '));
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export function sortPlushies(list: Plush[], mode: SortMode): Plush[] {
  const a = [...list];
  const byNo = (x: Plush, y: Plush) => x.residentNo - y.residentNo;
  switch (mode) {
    case 'welcome':
      // おむかえした日が古い順。日付が分からない子は住人番号の順で後ろへ
      return a.sort((x, y) => sortKey(x.welcomeDate) - sortKey(y.welcomeDate) || byNo(x, y));
    case 'newest':
      return a.sort((x, y) => y.createdAt.localeCompare(x.createdAt) || y.residentNo - x.residentNo);
    case 'name':
      return a.sort((x, y) => collator.compare(x.name, y.name) || byNo(x, y));
    case 'birthday':
      return a.sort((x, y) => monthDayKey(x.birthday) - monthDayKey(y.birthday) || byNo(x, y));
  }
}

/** 種類ごとに分ける（多い順）。しゅるい未入力は「しゅるい なし」 */
export function groupBySpecies(list: Plush[]): { key: string; items: Plush[] }[] {
  const m = new Map<string, Plush[]>();
  for (const p of list) {
    const k = p.species.trim() || 'しゅるい なし';
    m.set(k, [...(m.get(k) ?? []), p]);
  }
  return [...m.entries()].map(([key, items]) => ({ key, items })).sort((x, y) => y.items.length - x.items.length || collator.compare(x.key, y.key));
}

export function allGroups(list: Plush[]): string[] {
  return [...new Set(list.flatMap((p) => p.groups))].sort(collator.compare);
}

export function allSpecies(list: Plush[]): string[] {
  return [...new Set(list.map((p) => p.species).filter(Boolean))].sort(collator.compare);
}
