import { describe, expect, it } from 'vitest';
import { applyAction, battleWinner, createBattle, isDecided, remainingCards, scores, validateState } from '../../src/game/battle/engine';
import { judge, bestAssignment } from '../../src/game/battle/scoring';
import { generateTopics, isModeAvailable, MODES, viablePool } from '../../src/game/battle/topics';
import type { BattleState, ModeId, PlayerIndex } from '../../src/game/battle/types';
import { getPlayerView } from '../../src/game/battle/view';
import { Rng } from '../../src/game/rng';
import { realData } from './helpers';

const data = realData();
const players: BattleState['players'] = [{ name: 'A', isCpu: false }, { name: 'B', isCpu: false }];

function newBattle(seed = 1, mode: ModeId = 'standard') {
  return createBattle(data, { seed, mode, kind: 'pvp', players, now: '2026-01-01T00:00:00Z' });
}

function selectBoth(s: BattleState): BattleState {
  s = applyAction(s, { type: 'start' });
  s = applyAction(s, { type: 'confirmSelection', player: 0, cards: s.hands[0].slice(0, 7) });
  s = applyAction(s, { type: 'confirmSelection', player: 1, cards: s.hands[1].slice(0, 7) });
  return s;
}

/**
 * 各ラウンドの結果を決めるため、スナップショットの値を書き換える（A: プレイヤー1の勝ち、B: プレイヤー2の勝ち、D: 引き分け）。
 * selectBoth のあと playAll で出す順（選抜の先頭から）に合わせる。
 */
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

function playAll(s: BattleState): BattleState {
  while (s.phase !== 'finished') {
    if (s.phase === 'reveal') { s = applyAction(s, { type: 'nextRound' }); continue; }
    const p = s.activePlayer;
    s = applyAction(s, { type: 'playCard', player: p, card: remainingCards(s, p)[0] });
  }
  return s;
}

describe('勝敗判定', () => {
  it('通常ルールは大きい方が勝ち', () => {
    expect(judge(10, 5, false)).toBe(0);
    expect(judge(5, 10, false)).toBe(1);
  });
  it('逆転ルールは小さい方が勝ち', () => {
    expect(judge(10, 5, true)).toBe(1);
    expect(judge(5, 10, true)).toBe(0);
  });
  it('同値は引き分け', () => {
    expect(judge(7, 7, false)).toBeNull();
    expect(judge(7, 7, true)).toBeNull();
  });
  it('負の値（成長率など）も正しく比較する', () => {
    expect(judge(-1.5, -3.2, false)).toBe(0);
    expect(judge(-1.5, -3.2, true)).toBe(1);
  });
  it('丸め前の値で判定する（表示上同じでも差があれば勝敗がつく）', () => {
    expect(judge(84.0363, 84.0362, false)).toBe(0);
  });
});

describe('カード配布', () => {
  it('各プレイヤーに異なる10か国を配る（両者間でも重複なし）', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const s = newBattle(seed);
      expect(s.hands[0]).toHaveLength(10);
      expect(s.hands[1]).toHaveLength(10);
      expect(new Set([...s.hands[0], ...s.hands[1]]).size).toBe(20);
      expect(validateState(s)).toEqual([]);
    }
  });
  it('全20枚が全お題で比較可能（欠損がない）', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const s = newBattle(seed);
      for (const t of s.topics) for (const iso of [...s.hands[0], ...s.hands[1]]) {
        expect(data.value(t.statId, iso)).toBeTypeOf('number');
        expect(s.snapshot[t.statId][iso]).toBe(data.value(t.statId, iso));
      }
    }
  });
  it('同じシードからは同じ対戦が再現される', () => {
    expect(newBattle(42)).toEqual(newBattle(42));
    expect(newBattle(42).hands).not.toEqual(newBattle(43).hands);
  });
});

describe('お題', () => {
  it('全7ラウンドのお題と勝利条件が開始前から決まっている', () => {
    const s = newBattle(3);
    expect(s.phase).toBe('intro');
    expect(s.topics).toHaveLength(7);
    for (const t of s.topics) {
      expect(data.stat(t.statId).battle).toBe(true);
      if (t.reverse) expect(data.stat(t.statId).rev).toBe(true);
    }
    expect(new Set(s.topics.map((t) => t.statId)).size).toBe(7);
  });
  it('スタンダードは分野バランス（人口・面積・経済2、農業2、資源1、社会など2）', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const s = newBattle(seed);
      const g = s.topics.map((t) => data.groupOf(t.statId)).sort().join('');
      expect(g).toBe('AABBCDD');
      expect(s.topics.filter((t) => t.reverse).length).toBeLessThanOrEqual(2);
    }
  });
  it('利用可能な全モードでお題が成立し、20か国以上の候補がある', () => {
    for (const m of MODES) {
      if (!isModeAvailable(data, m.id).ok) continue;
      for (let seed = 1; seed <= 15; seed++) {
        const r = generateTopics(data, m.id, new Rng(seed));
        expect(r.topics).toHaveLength(7);
        expect(viablePool(data, r.topics.map((t) => t.statId)).length).toBeGreaterThanOrEqual(20);
      }
    }
  });
  it('候補が不足するデータでも無限ループせず、別のお題に切り替えるか例外で終わる', () => {
    // 1統計しかバトル対象にしないデータを作る
    const fake = Object.create(data);
    fake.stats = data.stats.map((s) => ({ ...s, battle: s.id === 'population' }));
    const t0 = Date.now();
    expect(() => generateTopics(fake, 'agri', new Rng(1))).toThrow();
    expect(Date.now() - t0).toBeLessThan(5000);
  });
});

describe('選抜と進行', () => {
  it('7枚ちょうどでなければ確定できない', () => {
    let s = applyAction(newBattle(5), { type: 'start' });
    expect(() => applyAction(s, { type: 'confirmSelection', player: 0, cards: s.hands[0].slice(0, 6) })).toThrow();
    expect(() => applyAction(s, { type: 'confirmSelection', player: 0, cards: s.hands[0].slice(0, 8) })).toThrow();
    expect(() => applyAction(s, { type: 'confirmSelection', player: 0, cards: [...s.hands[0].slice(0, 6), s.hands[0][0]] })).toThrow();
    expect(() => applyAction(s, { type: 'confirmSelection', player: 0, cards: s.hands[1].slice(0, 7) })).toThrow();
    s = applyAction(s, { type: 'confirmSelection', player: 0, cards: s.hands[0].slice(0, 7) });
    expect(s.activePlayer).toBe(1);
  });
  it('手番でないプレイヤーは操作できない', () => {
    const s = applyAction(newBattle(6), { type: 'start' });
    expect(() => applyAction(s, { type: 'confirmSelection', player: 1, cards: s.hands[1].slice(0, 7) })).toThrow();
  });
  it('使用済みカード・選抜外カードは出せない', () => {
    let s = selectBoth(newBattle(7));
    const p0 = s.activePlayer;
    const card = remainingCards(s, p0)[0];
    s = applyAction(s, { type: 'playCard', player: p0, card });
    const p1 = s.activePlayer;
    s = applyAction(s, { type: 'playCard', player: p1, card: remainingCards(s, p1)[0] });
    s = applyAction(s, { type: 'nextRound' });
    const who = s.activePlayer;
    const used = s.results[0].cards[who];
    expect(() => applyAction(s, { type: 'playCard', player: who, card: used })).toThrow();
    const notSelected = s.hands[who].find((c) => !s.selected[who]!.includes(c))!;
    expect(() => applyAction(s, { type: 'playCard', player: who, card: notSelected })).toThrow();
  });
  it('先にカードを選ぶプレイヤーは毎ラウンド交代する', () => {
    // 最終ラウンドまで行うよう、全ラウンド引き分けにする
    let s = rig(selectBoth(newBattle(8)), 'DDDDDDD');
    const firsts: number[] = [];
    while (s.phase !== 'finished') {
      if (s.phase === 'reveal') { s = applyAction(s, { type: 'nextRound' }); continue; }
      if (s.pending[0] === null && s.pending[1] === null) firsts.push(s.activePlayer);
      s = applyAction(s, { type: 'playCard', player: s.activePlayer, card: remainingCards(s, s.activePlayer)[0] });
    }
    expect(firsts).toEqual([0, 1, 0, 1, 0, 1, 0]);
  });
  it('勝敗が確定した時点で終わり（最大7ラウンド）、勝利数で勝者を決める', () => {
    let early = 0;
    for (let seed = 10; seed < 40; seed++) {
      const s = playAll(selectBoth(newBattle(seed)));
      const n = s.results.length;
      expect(n).toBeGreaterThanOrEqual(4);
      expect(n).toBeLessThanOrEqual(7);
      if (n < 7) early++;
      // 終わった時点で勝敗は確定している。1つ前のラウンドの時点ではまだ確定していない
      expect(isDecided(s.results)).toBe(true);
      expect(isDecided(s.results.slice(0, -1))).toBe(false);
      const { wins, draws } = scores(s);
      expect(wins[0] + wins[1] + draws).toBe(n);
      if (n < 7) expect(Math.abs(wins[0] - wins[1])).toBeGreaterThan(7 - n);
      const w = battleWinner(s);
      if (wins[0] === wins[1]) expect(w).toBeNull();
      else expect(w).toBe(wins[0] > wins[1] ? 0 : 1);
      for (const r of s.results) {
        const exp = r.values[0] === r.values[1] ? null : (r.topic.reverse ? (r.values[0] < r.values[1] ? 0 : 1) : (r.values[0] > r.values[1] ? 0 : 1));
        expect(r.winner).toBe(exp);
      }
      // 各プレイヤーは選抜したカードを1回ずつ使う（同じカードは2度使わない）
      for (const p of [0, 1] as PlayerIndex[]) {
        expect(new Set(s.results.map((r) => r.cards[p])).size).toBe(n);
      }
    }
    expect(early).toBeGreaterThan(0);
  });
});

describe('相手の未公開情報を見せない', () => {
  it('プレイヤービューに相手の手札・選抜・確定前カードが含まれない', () => {
    let s = selectBoth(newBattle(11));
    const p = s.activePlayer;
    s = applyAction(s, { type: 'playCard', player: p, card: remainingCards(s, p)[0] });
    const other = (1 - p) as PlayerIndex;
    const v = getPlayerView(s, other);
    const json = JSON.stringify(v);
    const oppHidden = s.hands[p].filter((c) => !s.results.some((r) => r.cards[p] === c));
    for (const iso of oppHidden) expect(json).not.toContain(`"${iso}"`);
    expect(v.opponentReady).toBe(true);
    expect(v.myHand).toEqual(s.hands[other]);
  });
});

describe('最適割り当て', () => {
  it('ビットDPが総当たりと一致する', () => {
    const rng = new Rng(99);
    for (let trial = 0; trial < 20; trial++) {
      const cards = ['a', 'b', 'c', 'd', 'e'];
      const m: Record<string, number[]> = {};
      for (const c of cards) m[c] = [rng.next(), rng.next(), rng.next()];
      const dp = bestAssignment(cards, 3, (c, t) => m[c][t]);
      let brute = -1;
      for (const x of cards) for (const y of cards) for (const z of cards) {
        if (new Set([x, y, z]).size < 3) continue;
        brute = Math.max(brute, m[x][0] + m[y][1] + m[z][2]);
      }
      expect(dp.total).toBeCloseTo(brute, 10);
      expect(new Set(dp.assign).size).toBe(3);
      expect(dp.assign.reduce((s, c, t) => s + m[c][t], 0)).toBeCloseTo(brute, 10);
    }
  });
});
