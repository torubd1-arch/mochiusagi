// あいまいな日付（年月だけ・年だけ・わからない）の計算と表示
import type { FuzzyDate } from '../data/types';

export type Precision = 'day' | 'month' | 'year' | 'unknown';

export function precisionOf(f: FuzzyDate | undefined): Precision {
  if (!f || !f.y) {
    // たんじょう日は「月日だけ（年なし）」も多いので、月日があれば day 扱いにする
    if (f && f.m && f.d) return 'day';
    return 'unknown';
  }
  if (f.m && f.d) return 'day';
  if (f.m) return 'month';
  return 'year';
}

/** 正しい日付か（2/30 などを防ぐ）。y がないときはうるう年として 2/29 を許す */
export function isValidFuzzy(f: FuzzyDate): boolean {
  if (f.y !== undefined && (!Number.isInteger(f.y) || f.y < 1900 || f.y > 2200)) return false;
  if (f.m !== undefined && (!Number.isInteger(f.m) || f.m < 1 || f.m > 12)) return false;
  if (f.d !== undefined) {
    if (!f.m || !Number.isInteger(f.d) || f.d < 1) return false;
    const days = new Date(f.y ?? 2000, f.m, 0).getDate();
    if (f.d > days) return false;
  }
  return true;
}

/** 表示用の文字列（小2までの漢字） */
export function formatFuzzy(f: FuzzyDate | undefined): string {
  if (!f) return 'わからない';
  const p = precisionOf(f);
  if (p === 'unknown') return 'わからない';
  if (!f.y) return `${f.m}月${f.d}日`;
  if (p === 'day') return `${f.y}年${f.m}月${f.d}日`;
  if (p === 'month') return `${f.y}年${f.m}月ごろ`;
  return `${f.y}年ごろ`;
}

/** 並べ替え用の数値。わからないものは Infinity（最後に来る） */
export function sortKey(f: FuzzyDate | undefined): number {
  if (!f || !f.y) return Number.POSITIVE_INFINITY;
  // 年だけ・年月だけのものは、その年（月）の始めとしてあつかう
  return f.y * 10000 + (f.m ?? 0) * 100 + (f.d ?? 0);
}

/** 月日だけを比べる値（たんじょう日順）。月日がなければ Infinity */
export function monthDayKey(f: FuzzyDate | undefined): number {
  if (!f || !f.m || !f.d) return Number.POSITIVE_INFINITY;
  return f.m * 100 + f.d;
}

function stripTime(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

/** 次のたんじょう日（記念日）までの日数。今日なら 0。月日が分からなければ null */
export function daysUntilNext(f: FuzzyDate | undefined, today: Date): number | null {
  if (!f || !f.m || !f.d) return null;
  const t = stripTime(today);
  for (const year of [t.getFullYear(), t.getFullYear() + 1, t.getFullYear() + 2, t.getFullYear() + 3, t.getFullYear() + 4]) {
    // 2/29 はうるう年でない年は 3/1 ではなく 2/28 にお祝いする
    const days = new Date(year, f.m, 0).getDate();
    const d = new Date(year, f.m - 1, Math.min(f.d, days));
    if (d >= t) return Math.round((d.getTime() - t.getTime()) / 86400000);
  }
  return null;
}

/** お迎えしてからの日数（日付まで分かるときだけ） */
export function daysSince(f: FuzzyDate | undefined, today: Date): number | null {
  if (!f || precisionOf(f) !== 'day' || !f.y) return null;
  const d = new Date(f.y, (f.m ?? 1) - 1, f.d ?? 1);
  return Math.floor((stripTime(today).getTime() - d.getTime()) / 86400000);
}

/** 「3年」「1年と2か月」などおおよその長さ（年まで分かれば出す） */
export function roughSince(f: FuzzyDate | undefined, today: Date): string | null {
  if (!f || !f.y) return null;
  const months = (today.getFullYear() - f.y) * 12 + (today.getMonth() + 1 - (f.m ?? 1));
  if (months < 0) return null;
  const y = Math.floor(months / 12);
  const m = months % 12;
  const approx = precisionOf(f) === 'day' ? '' : 'ぐらい';
  if (y === 0 && m === 0) return 'まだ1か月たっていない';
  if (y === 0) return `${m}か月${approx}`;
  if (m === 0 || !f.m) return `${y}年${approx}`;
  return `${y}年と${m}か月${approx}`;
}
