// 対戦の終了条件：勝敗が確定した時点で終了（最大7ラウンド）。MATCH POINT・完全勝利・記録への影響
import { describe, expect, it } from 'vitest';
import { applyAction, battleWinner, createBattle, remainingCards, scores } from '../../src/game/battle/engine';
import { isDecided, matchPointPlayers, skippedRounds, WIN_TARGET } from '../../src/game/battle/finish';
import { summarize } from '../../src/game/battle/summary';
import type { BattleKind, BattleState, PlayerIndex } from '../../src/game/battle/types';
import { finalKind } from '../../src/fx/verdict';
import { defaultSave, recordBattle } from '../../src/storage/save';
import { realData } from './helpers';

const data = realData();
const W = (s: string) => [...s].map((c) => ({ winner: c === 'A' ? 0 : c === 'B' ? 1 : null }) as { winner: PlayerIndex | null });

/** 2人とも選抜を終えた状態（kind ごと） */
function ready(kind: BattleKind, seed = 3): BattleState {
  const players: BattleState['players'] = kind === 'cpu'
    ? [{ name: 'P', isCpu: false }, { name: 'CPU', isCpu: true }]
    : [{ name: 'A', isCpu: false }, { name: 'B', isCpu: false }];
  let s = createBattle(data, { seed, mode: 'standard', kind, cpuLevel: kind === 'cpu' ? 'normal' : undefined, players, now: '2026-01-01T00:00:00Z' });
  s = applyAction(s, { type: 'start' });
  s = applyAction(s, { type: 'confirmSelection', player: 0, cards: s.hands[0].slice(0, 7) });
  s = applyAction(s, { type: 'confirmSelection', player: 1, cards: s.hands[1].slice(0, 7) });
  return s;
}

/** 各ラウンドの結果を決める（A: プレイヤー1の勝ち、B: プレイヤー2の勝ち、D: 引き分け）。選抜の先頭から順に出す前提 */
function rig(s: BattleState, outcomes: string): BattleState {
  const snapshot = structuredClone(s.snapshot);
  [...outcomes].forEach((o, r) => {
    const tp = s.topics[r];
    const hi = tp.reverse ? 1 : 100;
    const lo = tp.reverse ? 100 : 1;
    const [a, b] = o === 'A' ? [hi, lo] : o === 'B' ? [lo, hi] : [50, 50];
    snapshot[tp.statId][s.selected[0]![r]] = a;
    snapshot[tp.statId][s.selected[1]![r]] = b;
  });
  return { ...s, snapshot };
}

/** 終わるまで進める。各ラウンドの開始時の MATCH POINT 対象者も返す */
function playOut(s: BattleState): { s: BattleState; mp: PlayerIndex[][] } {
  const mp: PlayerIndex[][] = [];
  while (s.phase !== 'finished') {
    if (s.phase === 'reveal') {
      if (s.kind === 'online') {
        s = applyAction(s, { type: 'nextRound', player: 0 });
        s = applyAction(s, { type: 'nextRound', player: 1 });
      } else {
        s = applyAction(s, { type: 'nextRound' });
      }
      continue;
    }
    if (s.pending[0] === null && s.pending[1] === null) mp.push(matchPointPlayers(s.results));
    const p = s.kind === 'online' ? (s.pending[0] === null ? 0 : 1) : s.activePlayer;
    s = applyAction(s, { type: 'playCard', player: p, card: remainingCards(s, p)[0] });
  }
  return { s, mp };
}

describe('勝敗確定の判定', () => {
  it('相手が残りをすべて勝っても追いつけなくなった時点で確定する', () => {
    expect(WIN_TARGET).toBe(4);
    expect(isDecided(W('AAA'))).toBe(false);
    expect(isDecided(W('AAAA'))).toBe(true); // 4−0（残り3）
    expect(isDecided(W('ABABAB'))).toBe(false); // 3−3（残り1）
    expect(isDecided(W('ABABABA'))).toBe(true);
    expect(isDecided(W('AABABA'))).toBe(true); // 4−2（残り1）
    // 引き分けを含む：3勝0敗3分（残り1）で確定、2勝0敗3分（残り2）は未確定
    expect(isDecided(W('DDDAAA'))).toBe(true);
    expect(isDecided(W('DDDAA'))).toBe(false);
    // 同点のまま全ラウンド終了（引き分け）
    expect(isDecided(W('DDDDDDD'))).toBe(true);
    expect(isDecided(W('ABDDDD'))).toBe(false);
    expect(skippedRounds(W('AAAA'))).toBe(3);
    expect(skippedRounds(W('ABABABA'))).toBe(0);
  });
  it('MATCH POINT：次のラウンドに勝てば勝利が確定するプレイヤー', () => {
    expect(matchPointPlayers(W('AA'))).toEqual([]);
    expect(matchPointPlayers(W('AAA'))).toEqual([0]); // 3−0 → 次に勝てば4勝
    expect(matchPointPlayers(W('BBAB'))).toEqual([1]); // 1−3（残り3）
    expect(matchPointPlayers(W('ABABAB'))).toEqual([0, 1]); // 最終ラウンドで同点
    expect(matchPointPlayers(W('AABAB'))).toEqual([0]); // 3−2（残り2）：Aが勝てば4−2で確定、Bが勝っても3−3で未確定
    expect(matchPointPlayers(W('DDDAA'))).toEqual([0]); // 2−0−3（残り2）：勝てば3−0で残り1、確定
    expect(matchPointPlayers(W('ABDDDD'))).toEqual([0, 1]);
    expect(matchPointPlayers(W('AAAA'))).toEqual([]); // 確定済み
  });
});

describe('対戦の進行（CPU・ローカル・オンラインすべて）', () => {
  for (const kind of ['cpu', 'pvp', 'online'] as BattleKind[]) {
    it(`${kind}：4連勝で4ラウンドで終了し、完全勝利になる`, () => {
      const { s, mp } = playOut(rig(ready(kind), 'AAAAAAA'));
      expect(s.phase).toBe('finished');
      expect(s.results).toHaveLength(4);
      expect(scores(s)).toEqual({ wins: [4, 0], draws: 0 });
      expect(battleWinner(s)).toBe(0);
      expect(finalKind(s.results, 0, [4, 0], WIN_TARGET)).toBe('perfect');
      expect(mp).toEqual([[], [], [], [0]]);
      // 終了後は操作できない
      expect(() => applyAction(s, { type: 'playCard', player: 0, card: remainingCards(s, 0)[0] })).toThrow();
      expect(() => applyAction(s, { type: 'nextRound', player: 0 })).toThrow();
    });
    it(`${kind}：引き分けを含む対戦は、追いつけなくなった時点で終了する`, () => {
      const { s } = playOut(rig(ready(kind), 'DDDAAAB'));
      expect(s.results).toHaveLength(6); // 3勝0敗3分、残り1ラウンドでは追いつけない
      expect(scores(s)).toEqual({ wins: [3, 0], draws: 3 });
      expect(battleWinner(s)).toBe(0);
      // 引き分けがあるので完全勝利ではない
      expect(finalKind(s.results, 0, [3, 0], WIN_TARGET)).toBe('victory');
    });
    it(`${kind}：最終ラウンドで決着する`, () => {
      const { s, mp } = playOut(rig(ready(kind), 'ABABABB'));
      expect(s.results).toHaveLength(7);
      expect(battleWinner(s)).toBe(1);
      expect(mp[6]).toEqual([0, 1]);
    });
  }
  it('全ラウンド引き分けなら7ラウンドすべて行い、引き分けで終わる', () => {
    const { s } = playOut(rig(ready('pvp'), 'DDDDDDD'));
    expect(s.results).toHaveLength(7);
    expect(battleWinner(s)).toBeNull();
  });
  it('3勝3敗から最終ラウンドが引き分けなら、引き分けで終わる', () => {
    const { s } = playOut(rig(ready('cpu'), 'ABABABD'));
    expect(s.results).toHaveLength(7);
    expect(battleWinner(s)).toBeNull();
  });
  it('オンライン：決着したラウンドも、両者が結果を確認してから終了する', () => {
    let s = rig(ready('online'), 'BBBB');
    for (let r = 0; r < 4; r++) {
      s = applyAction(s, { type: 'playCard', player: 1, card: remainingCards(s, 1)[0] });
      s = applyAction(s, { type: 'playCard', player: 0, card: remainingCards(s, 0)[0] });
      s = applyAction(s, { type: 'nextRound', player: 0 });
      expect(s.phase).toBe('reveal');
      s = applyAction(s, { type: 'nextRound', player: 1 });
    }
    expect(s.phase).toBe('finished');
    expect(battleWinner(s)).toBe(1);
  });
});

describe('記録への影響', () => {
  it('早く終わった対戦も1戦として記録し、使ったカードだけをコレクションに数える', () => {
    const { s } = playOut(rig(ready('cpu'), 'AAAAAAA'));
    let d = defaultSave();
    d = recordBattle(d, s, scores(s).wins, battleWinner(s));
    expect(d.battle.played).toBe(1);
    expect(d.battle.cpu.normal).toMatchObject({ w: 1, l: 0, d: 0 });
    expect(d.battle.history[0]).toMatchObject({ kind: 'cpu', wins: [4, 0], winner: 0 });
    const used = Object.values(d.collection).reduce((a, e) => a + e.used, 0);
    expect(used).toBe(4); // 人間のプレイヤーが出した4枚
    const met = s.results.flatMap((r) => r.cards);
    for (const iso of met) expect(d.collection[iso]).toBeDefined();
    // 出さなかったカードは登録しない
    for (const iso of s.selected[0]!.slice(4)) expect(d.collection[iso]).toBeUndefined();
  });
  it('過去の7ラウンド分の記録はそのまま読める', () => {
    const old = { ...defaultSave() };
    old.battle = { ...old.battle, played: 1, history: [{ at: '2026-01-01T00:00:00Z', kind: 'pvp', mode: 'standard', players: ['A', 'B'], wins: [5, 2], winner: 0 }] };
    const { s } = playOut(rig(ready('pvp'), 'BBBB'));
    const d = recordBattle(old, s, scores(s).wins, battleWinner(s));
    expect(d.battle.played).toBe(2);
    expect(d.battle.history.map((h) => h.wins)).toEqual([[0, 4], [5, 2]]);
  });
  it('対戦のまとめは行ったラウンドだけで作る', () => {
    const { s } = playOut(rig(ready('pvp'), 'AAAAAAA'));
    const sum = summarize(data, s);
    expect(sum.wins).toEqual([4, 0]);
    expect(sum.mvp).toHaveLength(4);
    expect(sum.mvp.every((m) => m.round < 4)).toBe(true);
  });
});
