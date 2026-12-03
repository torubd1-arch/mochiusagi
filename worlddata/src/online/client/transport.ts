// サーバーから受け取ったプレイヤー視点の情報（OnlineView）を、既存の対戦画面が使う形に合わせる。
// 相手の手札・選抜・未公開カードはもともと受け取っていないので、ここでも空のまま。
import type { BattleAction, BattleState, PlayerIndex } from '../../game/battle/types';
import type { PlayerView } from '../../game/battle/view';
import type { BattleTransport } from '../../transport/transport';
import type { OnlineView } from '../protocol';

export class OnlineTransport implements BattleTransport {
  private readonly state: BattleState;

  constructor(private readonly v: OnlineView, private readonly send: (a: BattleAction) => void) {
    this.state = toBattleState(v);
  }

  view(_player: PlayerIndex): PlayerView {
    void _player;
    return this.v.battle as PlayerView;
  }

  publicState(): BattleState {
    return this.state;
  }

  dispatch(action: BattleAction): void {
    this.send(action);
  }

  subscribe(): () => void {
    return () => undefined;
  }
}

/** 画面表示用の BattleState（自分の分だけ中身がある） */
export function toBattleState(v: OnlineView): BattleState {
  const b = v.battle as PlayerView;
  const me = v.me;
  const mine = <T,>(x: T, empty: T): [T, T] => (me === 0 ? [x, empty] : [empty, x]);
  return {
    version: 1,
    dataVersion: v.dataVersion ?? '',
    seed: 0,
    mode: v.mode,
    kind: 'online',
    players: [{ name: b.playerNames[0], isCpu: false }, { name: b.playerNames[1], isCpu: false }],
    topics: b.topics,
    poolSize: b.poolSize,
    hands: mine(b.myHand, []),
    selected: mine(b.mySelected, null),
    pending: mine(b.myPending, null),
    round: b.round,
    phase: b.phase,
    activePlayer: me,
    results: b.results,
    snapshot: {},
    strength: {},
    startedAt: v.startedAt ?? '',
    acks: mine(b.myAck, b.opponentAck),
  };
}
