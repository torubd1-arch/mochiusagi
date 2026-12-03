// カードとお題の相性（対戦に使える国の中での百分位）と、最適な割り当ての計算
import type { DataSet } from '../../data/dataset';
import type { Topic } from './types';

/** 勝敗判定：通常は大きい方、逆転ルールは小さい方が勝ち。同値は引き分け(null) */
export function judge(a: number, b: number, reverse: boolean): 0 | 1 | null {
  if (a === b) return null;
  if (reverse) return a < b ? 0 : 1;
  return a > b ? 0 : 1;
}

/**
 * 各お題について、pool 内の百分位（0〜100、同値は平均順位）を求める。
 * 逆転ルールのお題は「小さいほど高スコア」に反転する。
 */
export function strengthMatrix(data: DataSet, topics: Topic[], pool: string[]): Record<string, number[]> {
  const out: Record<string, number[]> = {};
  for (const iso of pool) out[iso] = [];
  topics.forEach((t) => {
    const vals = pool.map((iso) => ({ iso, v: data.value(t.statId, iso) as number }));
    vals.sort((x, y) => (t.reverse ? x.v - y.v : y.v - x.v));
    const n = vals.length;
    let i = 0;
    while (i < n) {
      let j = i;
      while (j + 1 < n && vals[j + 1].v === vals[i].v) j++;
      const avgRank = (i + j) / 2; // 0 始まり
      const score = n > 1 ? (100 * (n - 1 - avgRank)) / (n - 1) : 100;
      for (let k = i; k <= j; k++) out[vals[k].iso].push(score);
      i = j + 1;
    }
  });
  return out;
}

/**
 * cards から topics.length 枚を選び、各お題に1枚ずつ割り当てて score の合計を最大化する（ビットDP）。
 * 戻り値: 各お題に割り当てたカード
 */
export function bestAssignment(cards: string[], nTopics: number, score: (card: string, t: number) => number): { total: number; assign: string[] } {
  if (cards.length < nTopics) throw new Error('カードがお題の数より少ない');
  const full = (1 << nTopics) - 1;
  const NEG = -Infinity;
  let dp = new Array<number>(full + 1).fill(NEG);
  dp[0] = 0;
  // parents[i][mask] = i 枚目のカードを処理した後、mask に到達したときに使ったお題（-1 は使わなかった）と直前の mask
  const parents: { t: number; prev: number }[][] = [];
  cards.forEach((card) => {
    const next = dp.slice();
    const par = dp.map((_, mask) => ({ t: -1, prev: mask }));
    for (let mask = 0; mask <= full; mask++) {
      if (dp[mask] === NEG) continue;
      for (let t = 0; t < nTopics; t++) {
        if (mask & (1 << t)) continue;
        const nm = mask | (1 << t);
        const v = dp[mask] + score(card, t);
        if (v > next[nm]) {
          next[nm] = v;
          par[nm] = { t, prev: mask };
        }
      }
    }
    parents.push(par);
    dp = next;
  });
  const assign = new Array<string>(nTopics).fill('');
  let mask = full;
  for (let ci = cards.length - 1; ci >= 0; ci--) {
    const p = parents[ci][mask];
    if (p.t >= 0) {
      assign[p.t] = cards[ci];
      mask = p.prev;
    }
  }
  return { total: dp[full], assign };
}

/** 手札10枚の潜在的な強さ（最適な7枚を最適な順番で使ったときの百分位合計） */
export function handPotential(hand: string[], strength: Record<string, number[]>, nTopics: number): number {
  return bestAssignment(hand, nTopics, (c, t) => strength[c][t]).total;
}
