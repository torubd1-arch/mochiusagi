import { describe, expect, it } from 'vitest';
import {
  currentStreak, finalKind, FX_THRESHOLDS, isClose, isComebackVictory, isGiantKilling, isMatchPoint,
  isOverturnAt, isWorldNo1, mainFx, overwhelmRatioText, roundTags, streakTier, type Lookup, type RoundFacts,
} from '../../src/fx/verdict';

// テスト用の小さなデータ
const data: Record<string, Record<string, number>> = {
  gdp: { JPN: 100, BRA: 40, NZL: 2, FJI: 1 },
  population: { JPN: 1000, BRA: 200, NZL: 5, FJI: 1 },
  death_rate: { JPN: 10, BRA: 6, NZL: 9, FJI: 3 },
  sugar: { JPN: 0, BRA: -5, NZL: 1, FJI: 0 },
};
const look: Lookup = { value: (s, iso) => data[s]?.[iso], allIsos: ['JPN', 'BRA', 'NZL', 'FJI'] };
const fact = (over: Partial<RoundFacts>): RoundFacts => ({
  statId: 'gdp', reverse: false, cards: ['JPN', 'BRA'], values: [100, 40], winner: 0, ...over,
});
const W = (...w: (0 | 1 | null)[]) => w.map((winner) => ({ winner }));

describe('ラウンドの判定（演出の種類）', () => {
  it('圧勝：正の値同士で5倍以上（100 対 40 は2.5倍なので圧勝ではない）', () => {
    expect(roundTags(fact({}), look)).not.toContain('overwhelm');
    expect(roundTags(fact({ values: [100, 10] }), look)).toContain('overwhelm');
    expect(overwhelmRatioText(fact({ values: [100, 10] }))).toBe('約10倍');
    expect(overwhelmRatioText(fact({}))).toBe('約2.5倍');
  });
  it('僅差：相対差5%以内のみ', () => {
    expect(isClose(fact({ statId: 'death_rate', cards: ['BRA', 'NZL'], values: [100, 96] }))).toBe(true);
    expect(isClose(fact({ values: [100, 90] }))).toBe(false);
    expect(isClose(fact({ winner: null, values: [40, 40] }))).toBe(false);
  });
  it('負数・ゼロが絡むと比率演出はしない', () => {
    const f = fact({ statId: 'sugar', cards: ['NZL', 'BRA'], values: [1, -5], winner: 0 });
    expect(roundTags(f, look)).not.toContain('overwhelm');
    expect(overwhelmRatioText(f)).toBeNull();
  });
  it('逆転ルールは小さい方が勝ちとして比率を見る', () => {
    const f = fact({ statId: 'death_rate', reverse: true, cards: ['FJI', 'NZL'], values: [1, 9], winner: 0 });
    expect(roundTags(f, look)).toContain('overwhelm');
  });
  it('世界1位：通常は最大値、逆転は最小値の国が1位', () => {
    expect(isWorldNo1(fact({}), look)).toBe(true);
    expect(isWorldNo1(fact({ cards: ['BRA', 'NZL'], values: [40, 2], winner: 0 }), look)).toBe(false);
    expect(isWorldNo1(fact({ statId: 'death_rate', reverse: true, cards: ['FJI', 'NZL'], values: [3, 9], winner: 0 }), look)).toBe(true);
  });
  it('大金星：通常のお題で人口10倍以上の大国に小国が勝つ。規模の統計と逆転は除外', () => {
    expect(isGiantKilling(fact({ statId: 'death_rate', cards: ['NZL', 'JPN'], values: [10, 9], winner: 0 }), look)).toBe(true);
    expect(isGiantKilling(fact({ statId: 'population', cards: ['NZL', 'JPN'], values: [5, 1000], winner: 0 }), look)).toBe(false);
    expect(isGiantKilling(fact({ statId: 'death_rate', reverse: true, cards: ['FJI', 'JPN'], values: [3, 10], winner: 0 }), look)).toBe(false);
    // 人口差が10倍に届かない場合は対象外
    expect(isGiantKilling(fact({ statId: 'death_rate', cards: ['BRA', 'JPN'], values: [6, 10], winner: 1 }), look)).toBe(false);
  });
  it('引き分けは draw のみ', () => {
    expect(roundTags(fact({ winner: null, values: [40, 40] }), look)).toEqual(['draw']);
    expect(mainFx(['draw'], false)).toBe('draw');
  });
});

describe('メインの演出の優先順位', () => {
  it('大金星 > 世界1位 > 逆転 > 圧勝 > 僅差 > 通常', () => {
    expect(mainFx(['giant', 'worldNo1'], true)).toBe('giant');
    expect(mainFx(['worldNo1', 'overwhelm'], false)).toBe('worldNo1');
    expect(mainFx(['overwhelm'], true)).toBe('comeback');
    expect(mainFx(['overwhelm', 'close'], false)).toBe('overwhelm');
    expect(mainFx(['close'], false)).toBe('close');
    expect(mainFx([], false)).toBe('win');
  });
});

describe('対戦全体の流れ（連勝・逆転・最終勝利）', () => {
  it('連勝数と段階', () => {
    expect(currentStreak(W(1, 0, 0, 0))).toEqual({ player: 0, count: 3 });
    expect(currentStreak(W(0, null))).toEqual({ player: null, count: 0 });
    expect(streakTier(2)).toBe(0);
    expect(streakTier(3)).toBe(3);
    expect(streakTier(6)).toBe(5);
    expect(streakTier(7)).toBe(7);
  });
  it('勝ち越しの側が入れ替わったラウンドだけ逆転（同点を挟んでもよい）', () => {
    expect(isOverturnAt(W(0, 1, 1), 2)).toBe(true); // 1-0 → 1-1 → 1-2
    expect(isOverturnAt(W(0, 0, 1, 1, 1), 4)).toBe(true); // 2-0 → 2-1 → 2-2 → 2-3
    expect(isOverturnAt(W(0, 0, 1), 2)).toBe(false); // 2-0 → 2-1 のまま P0 リード
    expect(isOverturnAt(W(0, 1, 0), 2)).toBe(false); // 1-0 → 1-1 → 2-1 は同じ側の勝ち越しが続くだけ
    expect(isOverturnAt(W(0, 1, 1, 0), 3)).toBe(false); // 1-2 のあと P0 が 2-2 に戻すのは、勝ち越しの入れ替わりではない
    expect(isOverturnAt(W(0, 1), 1)).toBe(false);
  });
  it('対戦全体の逆転勝ち：途中で負けていて、最後に勝ち越した', () => {
    expect(isComebackVictory(W(1, 1, 0, 0, 0), 0)).toBe(true); // 0-2 から 3-2
    expect(isComebackVictory(W(0, 0, 0, 1, 1, 1, 1), 1)).toBe(true); // 途中で P0 リード、最後は P1 が 4-3
    expect(isComebackVictory(W(0, 0, 0, 0, 0, 0, 0), 0)).toBe(false); // 一度も負けていない
    expect(isComebackVictory(W(0, 1), null)).toBe(false);
  });
  it('最終勝利の種類', () => {
    const seven = (w: 0 | 1) => Array.from({ length: 7 }, () => ({ winner: w as 0 | 1 | null }));
    expect(finalKind(seven(0), 0, [7, 0], 7)).toBe('perfect');
    expect(finalKind(W(1, 1, 0, 0, 0), 0, [3, 2], 7)).toBe('comeback');
    expect(finalKind(W(0, 1, 0, 1, 0, 1, 0), 0, [4, 3], 7)).toBe('victory');
    expect(finalKind(W(0, 1), null, [1, 1], 2)).toBe('draw');
  });
  it('MATCH POINT：3勝以上かつ2勝以上のリード', () => {
    expect(isMatchPoint([3, 1])).toBe(true);
    expect(isMatchPoint([3, 2])).toBe(false);
    expect(isMatchPoint([2, 0])).toBe(false);
    expect(FX_THRESHOLDS.matchPointWins).toBe(3);
  });
});
