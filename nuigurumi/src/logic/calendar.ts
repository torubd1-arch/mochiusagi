// おいわい広場（たんじょう日カレンダー）の計算
import type { Memory, Plush } from '../data/types';
import { daysSince, daysUntilNext, precisionOf } from './fuzzyDate';

export interface CalendarMark {
  kind: 'birthday' | 'welcome' | 'memory';
  plushIds: string[];
  /** おむかえ何年目か（おむかえの年が分かるとき） */
  years?: number;
  memoryId?: string;
  title: string;
}

/** 日曜はじまりの 月の表（前後の月の日は null） */
export function monthGrid(year: number, month: number): (number | null)[][] {
  const first = new Date(year, month - 1, 1).getDay();
  const days = new Date(year, month, 0).getDate();
  const cells: (number | null)[] = [...Array(first).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(null);
  const weeks: (number | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

/** うるう年でない年の 2/29 は 2/28 にずらす */
function dayInYear(year: number, m: number, d: number): number {
  return Math.min(d, new Date(year, m, 0).getDate());
}

/** その月の おいわい（日 → しるし） */
export function marksOfMonth(plushies: Plush[], memories: Memory[], year: number, month: number): Map<number, CalendarMark[]> {
  const out = new Map<number, CalendarMark[]>();
  const add = (day: number, mark: CalendarMark) => out.set(day, [...(out.get(day) ?? []), mark]);
  for (const p of plushies) {
    if (p.birthday.m === month && p.birthday.d) add(dayInYear(year, month, p.birthday.d), { kind: 'birthday', plushIds: [p.id], title: `${p.name} の おたんじょう日` });
    const w = p.welcomeDate;
    if (w.m === month && w.d && precisionOf(w) === 'day') {
      if (w.y && w.y < year) add(dayInYear(year, month, w.d), { kind: 'welcome', plushIds: [p.id], years: year - w.y, title: `${p.name} おむかえ${year - w.y}年` });
      else if (w.y === year) add(w.d, { kind: 'welcome', plushIds: [p.id], years: 0, title: `${p.name} が おうちに 来た日` });
    }
  }
  for (const m of memories) {
    if (m.date.y === year && m.date.m === month && m.date.d) add(m.date.d, { kind: 'memory', plushIds: m.plushIds, memoryId: m.id, title: m.title });
  }
  return out;
}

export interface Celebration {
  plush: Plush;
  kind: 'birthday' | 'welcome';
  years?: number;
}

/** 今日 おいわいする子（たんじょう日・おむかえきねん日） */
export function todaysCelebrations(plushies: Plush[], today: Date): Celebration[] {
  const out: Celebration[] = [];
  for (const p of [...plushies].sort((a, b) => a.residentNo - b.residentNo)) {
    if (daysUntilNext(p.birthday, today) === 0) out.push({ plush: p, kind: 'birthday' });
    const since = daysSince(p.welcomeDate, today);
    if (since !== null && since > 0 && daysUntilNext(p.welcomeDate, today) === 0) out.push({ plush: p, kind: 'welcome', years: today.getFullYear() - p.welcomeDate.y! });
  }
  return out;
}

export interface WelcomeAge {
  plush: Plush;
  /** 日数（日まで分かるとき） */
  days: number | null;
}

/** おうちに来てからの日数（長い順。日付が分からない子は さいご） */
export function welcomeAges(plushies: Plush[], today: Date): WelcomeAge[] {
  return plushies
    .map((p) => ({ plush: p, days: daysSince(p.welcomeDate, today) }))
    .sort((a, b) => (b.days ?? -1) - (a.days ?? -1) || a.plush.residentNo - b.plush.residentNo);
}

export const WEEK_NAMES = ['日', '月', '火', '水', '木', '金', '土'];
