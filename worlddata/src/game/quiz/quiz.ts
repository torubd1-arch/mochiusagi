// 二択クイズ「どっちが上？」
import type { DataSet } from '../../data/dataset';
import { formatValue, inSentence } from '../../data/format';
import type { StatDef } from '../../data/types';
import { Rng } from '../rng';
import { ordinal, t } from '../../i18n/lang';

export type QuizDifficulty = 'intro' | 'standard' | 'master';

export const QUIZ_DIFFICULTIES: { id: QuizDifficulty; ja: string; desc: string }[] = [
  { id: 'intro', get ja() { return t('入門', 'Beginner'); }, get desc() { return t('基本的な統計・大きな差。国カードのヒントあり', 'Basic statistics with big gaps. Country hints shown'); } },
  { id: 'standard', get ja() { return t('標準', 'Standard'); }, get desc() { return t('幅広い統計。レーダーチャートあり', 'A wide range of statistics. Radar charts shown'); } },
  { id: 'master', get ja() { return t('達人', 'Master'); }, get desc() { return t('マニアックな統計・僅差。ヒントなし', 'Obscure statistics, close calls. No hints'); } },
];

export interface QuizQuestion {
  statId: string;
  a: string;
  b: string;
  ask: 'more' | 'less';
  key: string;
}

export interface QuizState {
  difficulty: QuizDifficulty;
  seed: number;
  rngState: number;
  streak: number;
  asked: string[];
  current: QuizQuestion | null;
  status: 'asking' | 'answered' | 'over' | 'exhausted';
  lastAnswer?: { chosen: string; correct: boolean };
}

const STAT_WEIGHT: Record<QuizDifficulty, Record<1 | 2 | 3, number>> = {
  intro: { 1: 6, 2: 1, 3: 0 },
  standard: { 1: 2, 2: 3, 3: 1 },
  master: { 1: 1, 2: 2, 3: 4 },
};

export function questionKey(statId: string, a: string, b: string): string {
  return [statId, ...[a, b].sort()].join(':');
}

/** 正解の国。同値の問題は出題しないので必ずどちらかに決まる */
export function correctAnswer(data: DataSet, q: QuizQuestion): string {
  const va = data.value(q.statId, q.a) as number;
  const vb = data.value(q.statId, q.b) as number;
  const aWins = q.ask === 'more' ? va > vb : va < vb;
  return aWins ? q.a : q.b;
}

/** 表示上区別でき、同値でない2国か */
export function isDistinguishable(data: DataSet, stat: StatDef, a: string, b: string): boolean {
  const va = data.value(stat.id, a);
  const vb = data.value(stat.id, b);
  if (va === undefined || vb === undefined || va === vb) return false;
  return formatValue(va, stat.unit) !== formatValue(vb, stat.unit);
}

let popularCache: { data: DataSet; set: Set<string> } | null = null;
/** 入門向け：人口上位100か国（よく知られた国が出やすいように） */
function popularCountries(data: DataSet): Set<string> {
  if (popularCache?.data !== data) {
    const list = data.ranking('population').slice(0, 100).map((e) => e.iso);
    popularCache = { data, set: new Set(list) };
  }
  return popularCache.set;
}

export function generateQuestion(data: DataSet, difficulty: QuizDifficulty, rng: Rng, asked: Set<string>): QuizQuestion | null {
  const stats = data.stats.filter((s) => s.quiz && STAT_WEIGHT[difficulty][s.d] > 0);
  if (stats.length === 0) return null;
  for (let attempt = 0; attempt < 400; attempt++) {
    const stat = rng.weighted(stats, (s) => STAT_WEIGHT[difficulty][s.d]);
    let list = data.ranking(stat.id);
    if (difficulty === 'intro') {
      const pop = popularCountries(data);
      const filtered = list.filter((e) => pop.has(e.iso));
      if (filtered.length >= 6) list = filtered;
    }
    const n = list.length;
    if (n < 2) continue;
    const i = rng.int(n);
    let j: number;
    if (difficulty === 'intro') {
      const minGap = Math.max(3, Math.floor(n * 0.25));
      const far = list.map((_, k) => k).filter((k) => Math.abs(k - i) >= minGap);
      if (far.length === 0) continue;
      j = rng.pick(far);
    } else if (difficulty === 'standard') {
      const minGap = Math.max(2, Math.floor(n * 0.08));
      const far = list.map((_, k) => k).filter((k) => Math.abs(k - i) >= minGap);
      if (far.length === 0) continue;
      j = rng.pick(far);
    } else {
      // 達人：6割は順位の近い国同士
      if (rng.next() < 0.6) {
        const span = Math.max(2, Math.floor(n * 0.15));
        const near = list.map((_, k) => k).filter((k) => k !== i && Math.abs(k - i) <= span);
        if (near.length === 0) continue;
        j = rng.pick(near);
      } else {
        j = rng.int(n);
        if (j === i) continue;
      }
    }
    const a = list[i].iso;
    const b = list[j].iso;
    const key = questionKey(stat.id, a, b);
    if (asked.has(key)) continue;
    if (!isDistinguishable(data, stat, a, b)) continue;
    const ask: 'more' | 'less' = stat.rev && rng.next() < 0.3 ? 'less' : 'more';
    // 表示の左右はランダム
    const [x, y] = rng.next() < 0.5 ? [a, b] : [b, a];
    return { statId: stat.id, a: x, b: y, ask, key };
  }
  return null;
}

export function startQuiz(data: DataSet, difficulty: QuizDifficulty, seed: number): QuizState {
  const rng = new Rng(seed);
  const q = generateQuestion(data, difficulty, rng, new Set());
  return { difficulty, seed, rngState: rng.state, streak: 0, asked: q ? [q.key] : [], current: q, status: q ? 'asking' : 'exhausted' };
}

export function answerQuiz(data: DataSet, s: QuizState, chosen: string): QuizState {
  if (s.status !== 'asking' || !s.current) return s;
  const correct = correctAnswer(data, s.current) === chosen;
  return {
    ...s,
    streak: correct ? s.streak + 1 : s.streak,
    status: correct ? 'answered' : 'over',
    lastAnswer: { chosen, correct },
  };
}

export function nextQuestion(data: DataSet, s: QuizState): QuizState {
  if (s.status !== 'answered') return s;
  const rng = new Rng(0);
  rng.state = s.rngState;
  const asked = new Set(s.asked);
  const q = generateQuestion(data, s.difficulty, rng, asked);
  if (!q) return { ...s, rngState: rng.state, current: null, status: 'exhausted' };
  return { ...s, rngState: rng.state, asked: [...s.asked, q.key], current: q, status: 'asking', lastAnswer: undefined };
}

/** 回答後に表示する豆知識（収録データから自動生成。根拠のない情報は作らない） */
export function triviaFor(data: DataSet, q: QuizQuestion): string[] {
  const stat = data.stat(q.statId);
  const out: string[] = [];
  const top = data.ranking(q.statId)[0];
  if (top) {
    const n = data.ranking(q.statId).length;
    out.push(t(`${stat.ja}の世界1位は${data.country(top.iso).ja}（データのある${n}か国中）。`, `World No.1 in ${inSentence(stat.ja)}: ${data.country(top.iso).ja} (out of ${n} countries with data).`));
  }
  for (const iso of [q.a, q.b]) {
    const c = data.country(iso);
    const f = c.facts.find((x) => x.s !== q.statId);
    if (f) out.push(t(`${c.ja}は「${data.stat(f.s).ja}」が世界${f.r}位。`, `${c.ja} ranks ${ordinal(f.r)} in the world in "${data.stat(f.s).ja}".`));
  }
  return out;
}
