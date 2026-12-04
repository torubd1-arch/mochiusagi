// オンライン対戦用のエンジン動作（同時選抜・同時選択・両者確認で次へ）と、端末への記録
import { describe, expect, it } from 'vitest';
import { applyAction, createBattle, isDecided, remainingCards } from '../../src/game/battle/engine';
import type { BattleState } from '../../src/game/battle/types';
import { getPlayerView } from '../../src/game/battle/view';
import { defaultSave, recordBattle } from '../../src/storage/save';
import { realData } from './helpers';

const data = realData();
const players: BattleState['players'] = [{ name: 'A', isCpu: false }, { name: 'B', isCpu: false }];
const online = () => applyAction(createBattle(data, { seed: 7, mode: 'standard', kind: 'online', players, now: '2026-01-01T00:00:00Z' }), { type: 'start' });

describe('オンライン対戦のエンジン', () => {
  it('選抜は順番を問わず同時に行え、両者そろうとバトル開始', () => {
    let s = online();
    s = applyAction(s, { type: 'confirmSelection', player: 1, cards: s.hands[1].slice(0, 7) });
    expect(s.phase).toBe('select');
    expect(getPlayerView(s, 0).opponentSelected).toBe(true);
    expect(getPlayerView(s, 0).myHand).not.toContain(s.hands[1][0]);
    s = applyAction(s, { type: 'confirmSelection', player: 0, cards: s.hands[0].slice(0, 7) });
    expect(s.phase).toBe('play');
  });

  it('カード選択も同時、公開後は両者の確認で次のラウンドへ', () => {
    let s = online();
    s = applyAction(s, { type: 'confirmSelection', player: 0, cards: s.hands[0].slice(0, 7) });
    s = applyAction(s, { type: 'confirmSelection', player: 1, cards: s.hands[1].slice(0, 7) });
    for (let r = 0; r < 7 && s.phase !== 'finished'; r++) {
      // 毎ラウンド後手側から出しても良い
      s = applyAction(s, { type: 'playCard', player: 1, card: remainingCards(s, 1)[0] });
      expect(getPlayerView(s, 0).opponentReady).toBe(true);
      expect(JSON.stringify(getPlayerView(s, 0))).not.toContain(`"${s.pending[1]}"`);
      s = applyAction(s, { type: 'playCard', player: 0, card: remainingCards(s, 0)[0] });
      expect(s.phase).toBe('reveal');
      s = applyAction(s, { type: 'nextRound', player: 0 });
      expect(s.phase).toBe('reveal');
      expect(getPlayerView(s, 1).opponentAck).toBe(true);
      s = applyAction(s, { type: 'nextRound', player: 1 });
      // 勝敗が確定したラウンドの後は、両者の確認がそろうと終了する
      expect(s.phase).toBe(isDecided(s.results) ? 'finished' : 'play');
    }
    expect(s.phase).toBe('finished');
    expect(isDecided(s.results)).toBe(true);
  });

  it('1台での2人対戦は従来どおり手番制のまま', () => {
    let s = applyAction(createBattle(data, { seed: 7, mode: 'standard', kind: 'pvp', players }), { type: 'start' });
    expect(() => applyAction(s, { type: 'confirmSelection', player: 1, cards: s.hands[1].slice(0, 7) })).toThrow('手番ではありません');
    s = applyAction(s, { type: 'confirmSelection', player: 0, cards: s.hands[0].slice(0, 7) });
    expect(s.activePlayer).toBe(1);
  });
});

describe('オンライン対戦の記録', () => {
  it('自分から見た勝敗で集計し、同じ対戦は二重に記録しない', () => {
    let s = online();
    s = applyAction(s, { type: 'confirmSelection', player: 0, cards: s.hands[0].slice(0, 7) });
    s = applyAction(s, { type: 'confirmSelection', player: 1, cards: s.hands[1].slice(0, 7) });
    let d = defaultSave();
    const opt = { me: 1 as const, key: 'room:1', end: 'resign' as const };
    d = recordBattle(d, s, [0, 0], 1, opt);
    d = recordBattle(d, s, [0, 0], 1, opt);
    expect(d.battle.online).toEqual({ w: 1, l: 0, d: 0 });
    expect(d.battle.played).toBe(1);
    expect(d.battle.history[0]).toMatchObject({ kind: 'online', me: 1, end: 'resign' });
  });
});
