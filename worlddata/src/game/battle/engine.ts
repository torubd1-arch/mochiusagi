// 最大7ラウンド制カードバトルの進行（純粋関数）。画面・通信・保存から独立している。
import type { DataSet } from '../../data/dataset';
import { Rng } from '../rng';
import { dealHands } from './deal';
import { isDecided } from './finish';
import { judge, strengthMatrix } from './scoring';
import { generateTopics } from './topics';
import {
  HAND_SIZE, PICK_SIZE, ROUNDS,
  type BattleAction, type BattleKind, type BattleState, type CpuLevel, type ModeId, type PlayerIndex, type PlayerInfo, type RoundResult,
} from './types';

export interface CreateOptions {
  seed: number;
  mode: ModeId;
  kind: BattleKind;
  cpuLevel?: CpuLevel;
  players: [PlayerInfo, PlayerInfo];
  now?: string;
}

export function createBattle(data: DataSet, opt: CreateOptions): BattleState {
  const rng = new Rng(opt.seed);
  const { topics, pool } = generateTopics(data, opt.mode, rng);
  const strengthAll = strengthMatrix(data, topics, pool);
  const deal = dealHands(pool, strengthAll, topics.length, rng);
  const cards = [...deal.hands[0], ...deal.hands[1]];
  const snapshot: Record<string, Record<string, number>> = {};
  for (const t of topics) {
    snapshot[t.statId] = {};
    for (const iso of cards) snapshot[t.statId][iso] = data.value(t.statId, iso) as number;
  }
  const strength: Record<string, number[]> = {};
  for (const iso of cards) strength[iso] = strengthAll[iso];
  return {
    version: 1,
    dataVersion: data.meta.dataVersion,
    seed: opt.seed,
    mode: opt.mode,
    kind: opt.kind,
    cpuLevel: opt.cpuLevel,
    players: opt.players,
    topics,
    poolSize: pool.length,
    hands: deal.hands,
    selected: [null, null],
    pending: [null, null],
    round: 0,
    phase: 'intro',
    activePlayer: 0,
    results: [],
    snapshot,
    strength,
    startedAt: opt.now ?? new Date().toISOString(),
  };
}

/** ラウンド r で先にカードを選ぶプレイヤー（毎ラウンド交代） */
export function firstPlayer(round: number): PlayerIndex {
  return (round % 2) as PlayerIndex;
}

export function usedCards(s: BattleState, p: PlayerIndex): string[] {
  return s.results.map((r) => r.cards[p]);
}

export function remainingCards(s: BattleState, p: PlayerIndex): string[] {
  const used = new Set(usedCards(s, p));
  return (s.selected[p] ?? []).filter((c) => !used.has(c));
}

export function scores(s: BattleState): { wins: [number, number]; draws: number } {
  const wins: [number, number] = [0, 0];
  let draws = 0;
  for (const r of s.results) {
    if (r.winner === null) draws++;
    else wins[r.winner]++;
  }
  return { wins, draws };
}

export function battleWinner(s: BattleState): PlayerIndex | null {
  const { wins } = scores(s);
  if (wins[0] === wins[1]) return null;
  return wins[0] > wins[1] ? 0 : 1;
}

export { isDecided, matchPointPlayers, skippedRounds, WIN_TARGET } from './finish';

export class BattleError extends Error {}

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new BattleError(msg);
}

export function applyAction(s: BattleState, a: BattleAction): BattleState {
  switch (a.type) {
    case 'start':
      assert(s.phase === 'intro', 'すでに開始しています');
      return { ...s, phase: 'select', activePlayer: 0 };

    case 'confirmSelection': {
      assert(s.phase === 'select', '選抜フェーズではありません');
      assert(a.player === 0 || a.player === 1, 'プレイヤーが不正です');
      if (s.kind !== 'online') assert(a.player === s.activePlayer, '手番ではありません');
      assert(s.selected[a.player] === null, 'すでに選抜済みです');
      const uniq = new Set(a.cards);
      assert(a.cards.length === PICK_SIZE && uniq.size === PICK_SIZE, `${PICK_SIZE}枚ちょうど選んでください`);
      assert(a.cards.every((c) => s.hands[a.player].includes(c)), '配られていないカードは選べません');
      const selected = s.selected.slice() as BattleState['selected'];
      selected[a.player] = a.cards.slice();
      if (s.kind === 'online') {
        // オンライン対戦は両者が同時に選抜する。そろったらバトル開始
        if (!selected[0] || !selected[1]) return { ...s, selected };
        return { ...s, selected, phase: 'play', round: 0, activePlayer: firstPlayer(0) };
      }
      if (a.player === 0) return { ...s, selected, activePlayer: 1 };
      return { ...s, selected, phase: 'play', round: 0, activePlayer: firstPlayer(0) };
    }

    case 'playCard': {
      assert(s.phase === 'play', 'カードを出すフェーズではありません');
      assert(a.player === 0 || a.player === 1, 'プレイヤーが不正です');
      if (s.kind !== 'online') assert(a.player === s.activePlayer, '手番ではありません');
      assert(s.pending[a.player] === null, 'このラウンドはすでに確定済みです');
      assert(remainingCards(s, a.player).includes(a.card), '使用済み、または選抜していないカードです');
      const pending = s.pending.slice() as BattleState['pending'];
      pending[a.player] = a.card;
      const other = (1 - a.player) as PlayerIndex;
      if (pending[other] === null) return s.kind === 'online' ? { ...s, pending } : { ...s, pending, activePlayer: other };
      // 両者確定 → 同時公開して判定
      const topic = s.topics[s.round];
      const cards: [string, string] = [pending[0] as string, pending[1] as string];
      const values: [number, number] = [s.snapshot[topic.statId][cards[0]], s.snapshot[topic.statId][cards[1]]];
      const winner = judge(values[0], values[1], topic.reverse);
      const gap = Math.abs(s.strength[cards[0]][s.round] - s.strength[cards[1]][s.round]);
      const result: RoundResult = { round: s.round, topic, cards, values, winner, gap };
      const next: BattleState = { ...s, pending: [null, null], results: [...s.results, result], phase: 'reveal' };
      if (s.kind === 'online') next.acks = [false, false];
      return next;
    }

    case 'nextRound': {
      assert(s.phase === 'reveal', '公開フェーズではありません');
      if (s.kind === 'online') {
        // 両者が結果を確認してから次へ進む
        assert(a.player === 0 || a.player === 1, 'プレイヤーが不正です');
        const acks = (s.acks ?? [false, false]).slice() as [boolean, boolean];
        acks[a.player] = true;
        if (!acks[0] || !acks[1]) return { ...s, acks };
        const r = s.round + 1;
        // 勝敗が確定したら残りのラウンドは行わない
        if (r >= ROUNDS || isDecided(s.results)) return { ...s, acks: [false, false], phase: 'finished' };
        return { ...s, acks: [false, false], round: r, phase: 'play', activePlayer: firstPlayer(r) };
      }
      const round = s.round + 1;
      // 勝敗が確定したら残りのラウンドは行わない（相手が残りをすべて勝っても追いつけない時点で終了）
      if (round >= ROUNDS || isDecided(s.results)) return { ...s, phase: 'finished' };
      return { ...s, round, phase: 'play', activePlayer: firstPlayer(round) };
    }

    case 'markRecorded':
      return { ...s, recorded: true };
  }
}

export function validateState(s: BattleState): string[] {
  const errs: string[] = [];
  if (s.hands[0].length !== HAND_SIZE || s.hands[1].length !== HAND_SIZE) errs.push('手札の枚数が不正');
  const all = new Set([...s.hands[0], ...s.hands[1]]);
  if (all.size !== HAND_SIZE * 2) errs.push('両プレイヤーのカードが重複');
  if (s.topics.length !== ROUNDS) errs.push('お題の数が不正');
  return errs;
}
