// 今日の いっしょに あそぶ子（ルーレット）の 抽選
import type { Draw, Plush } from '../data/types';

export interface DrawPurpose {
  key: string;
  name: string;
  /** 結果の 文（「今日 いっしょに あそぶのは」など） */
  lead: string;
  defaultCount: number;
  /** チーム分け */
  teams?: boolean;
  icon: string;
}

export const PURPOSES: DrawPurpose[] = [
  { key: 'play', name: '今日 いっしょに あそぶ子', lead: '今日 いっしょに あそぶのは…', defaultCount: 1, icon: '🎈' },
  { key: 'sleep', name: '今日 いっしょに ねる子', lead: '今夜 いっしょに ねるのは…', defaultCount: 1, icon: '🌙' },
  { key: 'outing', name: '今日の おでかけメンバー', lead: 'おでかけメンバーは…', defaultCount: 3, icon: '👟' },
  { key: 'star', name: '今日の しゅやく', lead: '今日の しゅやくは…', defaultCount: 1, icon: '👑' },
  { key: 'team', name: 'おまかせ チーム分け', lead: 'チームが きまったよ！', defaultCount: 2, teams: true, icon: '🚩' },
];

export function purposeOf(key: string): DrawPurpose {
  return PURPOSES.find((p) => p.key === key) ?? PURPOSES[0];
}

export type DrawMode = 'random' | 'fair';

/** その子が さいごに えらばれた 時こく（ミリ秒）。えらばれたことがなければ ない */
export function lastPicked(history: Draw[]): Map<string, number> {
  const out = new Map<string, number>();
  for (const d of history) {
    const t = new Date(d.at).getTime();
    for (const id of d.plushIds) if ((out.get(id) ?? -Infinity) < t) out.set(id, t);
  }
  return out;
}

/**
 * えらぶときの おもみ。fair では さいきん えらばれていない子ほど 出やすい。
 * 1 回も えらばれていない子は 30 日ぶん。今日 えらばれた子も 0 には しない（ぜったい 出ないは かなしい）。
 */
export function weightOf(id: string, mode: DrawMode, last: Map<string, number>, now: number): number {
  if (mode === 'random') return 1;
  const t = last.get(id);
  if (t === undefined) return 31;
  const days = Math.max(0, (now - t) / 86400000);
  return 1 + Math.min(30, days);
}

/** pool から n にん えらぶ（同じ子は 1 回だけ） */
export function drawPlushes(pool: string[], n: number, mode: DrawMode, history: Draw[], rng: () => number, now = Date.now()): string[] {
  const last = lastPicked(history);
  const left = [...pool];
  const out: string[] = [];
  const count = Math.max(0, Math.min(n, left.length));
  while (out.length < count) {
    const ws = left.map((id) => weightOf(id, mode, last, now));
    const sum = ws.reduce((a, b) => a + b, 0);
    let r = rng() * sum;
    let i = 0;
    while (i < ws.length - 1 && r >= ws[i]) {
      r -= ws[i];
      i++;
    }
    out.push(left[i]);
    left.splice(i, 1);
  }
  return out;
}

/** チームに 分ける（人数の ちがいは 1 にんまで） */
export function splitTeams(ids: string[], teams: number, rng: () => number): string[][] {
  const t = Math.max(1, Math.min(teams, ids.length || 1));
  const shuffled = [...ids];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  const out: string[][] = Array.from({ length: t }, () => []);
  shuffled.forEach((id, i) => out[i % t].push(id));
  return out;
}

export const TEAM_NAMES = ['あかぐみ', 'しろぐみ', 'あおぐみ', 'きいろぐみ', 'みどりぐみ', 'ももいろぐみ'];

/** 抽選に 出られる子（外している子を のぞく） */
export function drawPool(plushies: Plush[], excluded: string[]): Plush[] {
  const ex = new Set(excluded);
  return plushies.filter((p) => !ex.has(p.id)).sort((a, b) => a.residentNo - b.residentNo);
}
