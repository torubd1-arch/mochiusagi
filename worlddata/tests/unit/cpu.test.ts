import { describe, expect, it } from 'vitest';
import { applyAction, createBattle, isDecided, remainingCards, scores } from '../../src/game/battle/engine';
import type { BattleState, CpuLevel, PlayerIndex } from '../../src/game/battle/types';
import { getPlayerView, type PlayerView } from '../../src/game/battle/view';
import { cpuPlayCard, cpuSelectCards } from '../../src/game/cpu/cpu';
import { Rng } from '../../src/game/rng';
import { realData } from './helpers';

const data = realData();

function run(level0: CpuLevel | 'first', level1: CpuLevel, seed: number): BattleState {
  const rng = new Rng(seed * 7 + 1);
  let s = createBattle(data, { seed, mode: 'standard', kind: 'cpu', cpuLevel: level1, players: [{ name: 'P', isCpu: false }, { name: 'CPU', isCpu: true }] });
  s = applyAction(s, { type: 'start' });
  const act = (p: PlayerIndex, lv: CpuLevel | 'first') => {
    const v = getPlayerView(s, p);
    if (s.phase === 'select') {
      const cards = lv === 'first' ? v.myHand.slice(0, 7) : cpuSelectCards(lv, data, v, rng);
      s = applyAction(s, { type: 'confirmSelection', player: p, cards });
    } else {
      const card = lv === 'first' ? v.myRemaining[0] : cpuPlayCard(lv, data, v, rng);
      s = applyAction(s, { type: 'playCard', player: p, card });
    }
  };
  while (s.phase !== 'finished') {
    if (s.phase === 'reveal') { s = applyAction(s, { type: 'nextRound' }); continue; }
    act(s.activePlayer, s.activePlayer === 0 ? level0 : level1);
  }
  return s;
}

describe('CPU', () => {
  it('各難易度で最後まで正しく対戦できる（選抜7枚・カード再利用なし）', () => {
    for (const lv of ['easy', 'normal', 'hard'] as CpuLevel[]) {
      for (let seed = 1; seed <= 5; seed++) {
        const s = run('first', lv, seed);
        // 勝敗が確定した時点で終わる（最大7ラウンド）
        expect(s.phase).toBe('finished');
        expect(isDecided(s.results)).toBe(true);
        const n = s.results.length;
        expect(n).toBeGreaterThanOrEqual(4);
        expect(n).toBeLessThanOrEqual(7);
        expect(new Set(s.results.map((r) => r.cards[1])).size).toBe(n);
        expect(remainingCards(s, 1)).toHaveLength(7 - n);
      }
    }
  });

  it('CPUは相手の未公開情報を参照しない（相手の手札を入れ替えても判断が変わらない）', () => {
    for (const lv of ['easy', 'normal', 'hard'] as CpuLevel[]) {
      let s = createBattle(data, { seed: 77, mode: 'standard', kind: 'cpu', cpuLevel: lv, players: [{ name: 'P', isCpu: false }, { name: 'CPU', isCpu: true }] });
      s = applyAction(s, { type: 'start' });
      s = applyAction(s, { type: 'confirmSelection', player: 0, cards: s.hands[0].slice(0, 7) });
      // プレイヤー0の手札・選抜を別の国に書き換えた状態を作る
      const pool = data.countries.map((c) => c.iso3).filter((c) => !s.hands[0].includes(c) && !s.hands[1].includes(c));
      const tampered: BattleState = { ...s, hands: [pool.slice(0, 10), s.hands[1]], selected: [pool.slice(0, 7), null] };
      const v1 = getPlayerView(s, 1);
      const v2 = getPlayerView(tampered, 1);
      expect(v1).toEqual(v2);
      const pick = (v: PlayerView) => cpuSelectCards(lv, data, v, new Rng(5));
      expect(pick(v1)).toEqual(pick(v2));
      // CPU に渡す情報に相手の手札は含まれない
      const json = JSON.stringify(v1);
      for (const iso of s.hands[0]) expect(json).not.toContain(`"${iso}"`);
    }
  });

  it('HARD は EASY より強い（同じ配布で多数回対戦）', () => {
    let hardWins = 0;
    let easyWins = 0;
    for (let seed = 1; seed <= 40; seed++) {
      // プレイヤー0を EASY、1 を HARD として対戦させる
      const s = run('easy', 'hard', seed);
      const { wins } = scores(s);
      hardWins += wins[1];
      easyWins += wins[0];
    }
    expect(hardWins).toBeGreaterThan(easyWins * 1.5);
  });
});
