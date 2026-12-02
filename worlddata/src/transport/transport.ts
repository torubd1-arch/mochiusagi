// 対戦の操作方式を抽象化する層。
// 初期版は「1台の端末で交互に操作する」ローカル方式のみ。将来のネット対戦では、
// サーバーを正とする実装（相手の未公開手札を送らない）に差し替える。
import { applyAction } from '../game/battle/engine';
import type { BattleAction, BattleState, PlayerIndex } from '../game/battle/types';
import { getPlayerView, type PlayerView } from '../game/battle/view';

export interface BattleTransport {
  /** 画面に表示してよいのはこのビューだけ */
  view(player: PlayerIndex): PlayerView;
  /** 公開フェーズ・終了後の全体情報（ローカル対戦用） */
  publicState(): BattleState;
  dispatch(action: BattleAction): void;
  subscribe(fn: () => void): () => void;
}

export class LocalTransport implements BattleTransport {
  private state: BattleState;
  private listeners = new Set<() => void>();
  private persist: (s: BattleState) => void;

  constructor(initial: BattleState, persist: (s: BattleState) => void) {
    this.state = initial;
    this.persist = persist;
  }

  view(player: PlayerIndex): PlayerView {
    return getPlayerView(this.state, player);
  }

  publicState(): BattleState {
    return this.state;
  }

  dispatch(action: BattleAction): void {
    this.state = applyAction(this.state, action);
    this.persist(this.state);
    this.listeners.forEach((f) => f());
  }

  subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }
}
