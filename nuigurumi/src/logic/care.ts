// びょういん・びよういん：おせわの きろく
import type { CareLog, Plush } from '../data/types';
import { sortKey } from './fuzzyDate';
import { dayString } from './random';

export const CARE_KINDS: { name: string; icon: string }[] = [
  { name: 'おふろ・せんたく', icon: '🛁' },
  { name: 'ブラッシング', icon: '🪮' },
  { name: 'しゅうり', icon: '🪡' },
  { name: 'おきがえ', icon: '👕' },
  { name: 'けんこう しんだん', icon: '🩺' },
  { name: 'そのほか', icon: '💗' },
];

export function careIcon(kind: string): string {
  return CARE_KINDS.find((k) => k.name === kind)?.icon ?? '💗';
}

/** 新しい じゅん */
export function sortCare(list: CareLog[]): CareLog[] {
  return [...list].sort((a, b) => sortKey(b.date) - sortKey(a.date) || b.createdAt.localeCompare(a.createdAt));
}

export function careOf(list: CareLog[], plushId: string): CareLog[] {
  return sortCare(list.filter((c) => c.plushIds.includes(plushId)));
}

export interface NextCare {
  log: CareLog;
  /** 今日から 何日 あと（マイナスは すぎている） */
  days: number;
}

/** よていの ある おせわ（すぎた もの・近い じゅん）。同じ 子・同じ しゅるいは 新しい きろくの よていだけ */
export function upcomingCare(list: CareLog[], today: Date): NextCare[] {
  const t = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
  const latest = new Map<string, CareLog>();
  for (const c of sortCare(list)) {
    const key = `${[...c.plushIds].sort().join(',')}|${c.kind}`;
    if (!latest.has(key)) latest.set(key, c);
  }
  return [...latest.values()]
    .filter((c) => c.nextDate)
    .map((c) => {
      const [y, m, d] = c.nextDate!.split('-').map(Number);
      return { log: c, days: Math.round((new Date(y, m - 1, d).getTime() - t) / 86400000) };
    })
    .sort((a, b) => a.days - b.days);
}

/** いつも この 日数で よていを 出す（おふろは 30日 など。手で かえられる） */
export const DEFAULT_INTERVAL: Record<string, number> = { 'おふろ・せんたく': 30, ブラッシング: 7, 'けんこう しんだん': 90 };

export function suggestNext(kind: string, from: Date): string | null {
  const n = DEFAULT_INTERVAL[kind];
  return n ? dayString(new Date(from.getTime() + n * 86400000)) : null;
}

/** カルテの 見出し（その子の さいごの おせわ） */
export function lastCare(list: CareLog[], p: Plush): CareLog | undefined {
  return careOf(list, p.id)[0];
}
