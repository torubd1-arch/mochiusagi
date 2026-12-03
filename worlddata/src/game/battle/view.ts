// プレイヤー視点の情報。相手の手札・選抜・公開前の確定カードは含めない。
// CPU と画面はこのビューだけを使う（将来のネット対戦ではサーバーがこれだけを送る）。
import { remainingCards, scores } from './engine';
import type { BattleKind, BattleState, ModeId, Phase, PlayerIndex, RoundResult, Topic } from './types';

export interface PlayerView {
  me: PlayerIndex;
  mode: ModeId;
  kind: BattleKind;
  playerNames: [string, string];
  topics: Topic[];
  poolSize: number;
  round: number;
  phase: Phase;
  isMyTurn: boolean;
  myHand: string[];
  mySelected: string[] | null;
  myRemaining: string[];
  myPending: string | null;
  /** 相手がこのラウンドのカードを確定済みか（どのカードかは含まない） */
  opponentReady: boolean;
  /** 相手が7枚の選抜を終えたか（どのカードかは含まない） */
  opponentSelected: boolean;
  /** オンライン対戦：公開フェーズで自分／相手が「次へ」を押したか */
  myAck: boolean;
  opponentAck: boolean;
  /** 公開済みラウンドの結果（両者のカードと実際の数値） */
  results: RoundResult[];
  opponentUsed: string[];
  wins: [number, number];
  draws: number;
}

export function getPlayerView(s: BattleState, me: PlayerIndex): PlayerView {
  const opp = (1 - me) as PlayerIndex;
  const sc = scores(s);
  return {
    me,
    mode: s.mode,
    kind: s.kind,
    playerNames: [s.players[0].name, s.players[1].name],
    topics: s.topics.map((t) => ({ ...t })),
    poolSize: s.poolSize,
    round: s.round,
    phase: s.phase,
    isMyTurn: (s.phase === 'select' || s.phase === 'play') && s.activePlayer === me,
    myHand: s.hands[me].slice(),
    mySelected: s.selected[me] ? s.selected[me]!.slice() : null,
    myRemaining: remainingCards(s, me),
    myPending: s.pending[me],
    opponentReady: s.pending[opp] !== null,
    opponentSelected: s.selected[opp] !== null,
    myAck: s.acks?.[me] ?? false,
    opponentAck: s.acks?.[opp] ?? false,
    results: s.results.map((r) => ({ ...r, cards: [...r.cards] as [string, string], values: [...r.values] as [number, number] })),
    opponentUsed: s.results.map((r) => r.cards[opp]),
    wins: sc.wins,
    draws: sc.draws,
  };
}
