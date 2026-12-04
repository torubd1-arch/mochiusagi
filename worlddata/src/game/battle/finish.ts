// 対戦の終了条件（純粋関数）。最大7ラウンドで、勝敗が確定した時点で対戦を終える。
// 確定＝相手が残りのラウンドをすべて勝っても追いつけない（同点にもならない）こと。
// 引き分けがなければ先に4勝した側の勝ち。全ラウンドを終えたときも確定とする。
import { ROUNDS, type PlayerIndex } from './types';

type Results = readonly { winner: PlayerIndex | null }[];

/** 引き分けがない場合に勝利に必要な勝ち数（7ラウンド制なら4勝） */
export const WIN_TARGET = Math.floor(ROUNDS / 2) + 1;

function tally(results: Results): [number, number] {
  const w: [number, number] = [0, 0];
  for (const r of results) if (r.winner !== null) w[r.winner]++;
  return w;
}

/** 勝敗が確定したか（全ラウンド終了を含む） */
export function isDecided(results: Results, total = ROUNDS): boolean {
  const left = total - results.length;
  if (left <= 0) return true;
  const [a, b] = tally(results);
  return Math.abs(a - b) > left;
}

/** 実施しなかったラウンドの数（勝敗が早く決まったとき） */
export function skippedRounds(results: Results, total = ROUNDS): number {
  return Math.max(0, total - results.length);
}

/**
 * MATCH POINT：次のラウンドに勝てば勝利が確定するプレイヤー。
 * 最終ラウンドで同点なら両者が該当する。勝敗が確定済みなら空。
 */
export function matchPointPlayers(results: Results, total = ROUNDS): PlayerIndex[] {
  if (isDecided(results, total)) return [];
  const leftAfter = total - results.length - 1;
  const w = tally(results);
  return ([0, 1] as PlayerIndex[]).filter((p) => w[p] + 1 - w[1 - p] > leftAfter);
}
