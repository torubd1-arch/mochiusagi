// 対戦結果のまとめ（最も大差・僅差のラウンド、貢献したカード、発見した特徴）
import type { DataSet } from '../../data/dataset';
import { battleWinner, scores } from './engine';
import type { BattleState, PlayerIndex, RoundResult } from './types';

export interface BattleSummary {
  winner: PlayerIndex | null;
  wins: [number, number];
  draws: number;
  biggest: RoundResult | null;
  closest: RoundResult | null;
  /** 勝者（引き分けなら両者）の勝ちラウンドで使われたカード。貢献度（差の大きさ）順 */
  mvp: { iso: string; player: PlayerIndex; round: number; gap: number }[];
  discoveries: { iso: string; statId: string; rank: number }[];
}

export function summarize(data: DataSet, s: BattleState): BattleSummary {
  const { wins, draws } = scores(s);
  const winner = battleWinner(s);
  const decided = s.results.filter((r) => r.winner !== null);
  const biggest = decided.length ? decided.reduce((a, b) => (b.gap > a.gap ? b : a)) : null;
  const closest = decided.length ? decided.reduce((a, b) => (b.gap < a.gap ? b : a)) : null;
  const mvp = decided
    .filter((r) => winner === null || r.winner === winner)
    .map((r) => ({ iso: r.cards[r.winner as PlayerIndex], player: r.winner as PlayerIndex, round: r.round, gap: r.gap }))
    .sort((a, b) => b.gap - a.gap);
  const discoveries: BattleSummary['discoveries'] = [];
  const seen = new Set<string>();
  for (const r of s.results) {
    for (const iso of r.cards) {
      if (seen.has(iso)) continue;
      seen.add(iso);
      const f = data.countryMap.get(iso)?.facts[0];
      if (f) discoveries.push({ iso, statId: f.s, rank: f.r });
    }
  }
  return { winner, wins, draws, biggest, closest, mvp, discoveries: discoveries.slice(0, 6) };
}
