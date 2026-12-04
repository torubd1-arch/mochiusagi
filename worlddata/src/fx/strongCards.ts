// 強いカードの登場演出：配られた手札のうち、どれかのお題で上位に入るカードを選ぶ（見せ方だけで、勝敗には関係しない）。
// 画面には「強い」ことだけを光で示し、どのお題で何位かは出さない（選ぶ楽しみを残すため）。
import type { Topic } from '../game/battle/types';

export const STRONG_CARD = {
  /** お題の上位何割に入れば「強い」とするか（0.05 = 上位5%） */
  topShare: 0.05,
  /** 光らせる最大枚数 */
  max: 2,
} as const;

export interface RankLookup {
  /** 大きい順の順位と、データのある国の数 */
  rank(statId: string, iso: string): { rank: number; n: number } | null;
}

/**
 * 手札のうち、7つのお題のどれかで上位 topShare 以内に入るカードを、強い順に最大 max 枚返す。
 * 「少ない方が勝ち」のお題は、少ない側からの順位で見る。強さは全お題の中で一番良い位置（上位からの割合）で比べる。
 */
export function strongCards(data: RankLookup, topics: Topic[], hand: string[], opts: { topShare?: number; max?: number } = {}): string[] {
  const topShare = opts.topShare ?? STRONG_CARD.topShare;
  const max = opts.max ?? STRONG_CARD.max;
  const scored: { iso: string; best: number; order: number }[] = [];
  hand.forEach((iso, order) => {
    let best = Infinity;
    for (const tp of topics) {
      const r = data.rank(tp.statId, iso);
      if (!r || r.n === 0) continue;
      const pos = tp.reverse ? r.n - r.rank + 1 : r.rank;
      const cutoff = Math.max(1, Math.floor(r.n * topShare));
      if (pos <= cutoff) best = Math.min(best, pos / r.n);
    }
    if (best !== Infinity) scored.push({ iso, best, order });
  });
  return scored.sort((a, b) => a.best - b.best || a.order - b.order).slice(0, max).map((x) => x.iso);
}
