import { describe, expect, it } from 'vitest';
import { strongCards } from '../../src/fx/strongCards';

// 100か国の順位表：統計 s1 では A が1位・B が3位・C が50位、統計 s2 では D が100位（最下位）
const RANKS: Record<string, Record<string, number>> = {
  s1: { A: 1, B: 3, C: 50, D: 60, E: 6 },
  s2: { A: 40, B: 40, C: 40, D: 100, E: 99 },
};
const data = {
  rank: (statId: string, iso: string) => (RANKS[statId]?.[iso] ? { rank: RANKS[statId][iso], n: 100 } : null),
};

describe('強いカードの登場演出', () => {
  it('上位5%以内のカードだけを、強い順に最大2枚選ぶ', () => {
    const topics = [{ statId: 's1', reverse: false }];
    expect(strongCards(data, topics, ['C', 'B', 'A', 'E'])).toEqual(['A', 'B']);
  });
  it('上位5%に入るカードがなければ光らせない（6位は100か国中の上位5%に入らない）', () => {
    expect(strongCards(data, [{ statId: 's1', reverse: false }], ['C', 'D', 'E'])).toEqual([]);
  });
  it('「少ない方が勝ち」のお題は、少ない側からの順位で見る', () => {
    const topics = [{ statId: 's2', reverse: true }];
    expect(strongCards(data, topics, ['A', 'D', 'E'])).toEqual(['D', 'E']);
  });
  it('複数のお題のうち一番良い位置で比べ（同じなら手札の順）、データのない統計は無視する', () => {
    const topics = [{ statId: 's1', reverse: false }, { statId: 's2', reverse: true }, { statId: 'none', reverse: false }];
    expect(strongCards(data, topics, ['D', 'B', 'A'], { max: 3 })).toEqual(['D', 'A', 'B']);
  });
});
