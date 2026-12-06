import { describe, it, expect } from 'vitest';
import { formatFuzzy, isValidFuzzy, sortKey, daysUntilNext, roughSince, precisionOf } from '../../src/logic/fuzzyDate';
import { checkRelation, labelFromViewpoint, isAncestor, relationLabel } from '../../src/logic/relations';
import { suggestRelations, bestCandidate } from '../../src/logic/suggest';
import { forceLayout, familyLayout, countCrossings, minDistance } from '../../src/logic/layout';
import { sortPlushies, filterPlushies, groupBySpecies } from '../../src/logic/zukan';
import { todaysStar, upcomingDays, todaysNews } from '../../src/logic/village';
import { buildSample, buildMany } from '../../src/data/sample';
import { blankPlush, emptyCharacter, type Plush, type Relation } from '../../src/data/types';

function plush(id: string, no: number, extra: Partial<Plush> = {}, ch: Partial<Plush['character']> = {}): Plush {
  return { ...blankPlush(), id, residentNo: no, createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '', name: id, ...extra, character: { ...emptyCharacter(), ...ch } };
}
function rel(id: string, from: string, to: string, type: Relation['type'], label?: string): Relation {
  return { id, from, to, type, label, source: 'manual', createdAt: '2026-01-01T00:00:00.000Z' };
}

describe('あいまいな日付', () => {
  it('表示', () => {
    expect(formatFuzzy({ y: 2023, m: 5, d: 3 })).toBe('2023年5月3日');
    expect(formatFuzzy({ y: 2023, m: 5 })).toBe('2023年5月ごろ');
    expect(formatFuzzy({ y: 2023 })).toBe('2023年ごろ');
    expect(formatFuzzy({})).toBe('わからない');
    expect(formatFuzzy({ m: 3, d: 12 })).toBe('3月12日');
  });
  it('正しい日付か', () => {
    expect(isValidFuzzy({ y: 2023, m: 2, d: 29 })).toBe(false);
    expect(isValidFuzzy({ y: 2024, m: 2, d: 29 })).toBe(true);
    expect(isValidFuzzy({ m: 2, d: 29 })).toBe(true);
    expect(isValidFuzzy({ y: 2023, d: 3 })).toBe(false);
    expect(isValidFuzzy({})).toBe(true);
  });
  it('並べ替えでは わからないものが最後', () => {
    expect(sortKey({})).toBe(Infinity);
    expect(sortKey({ y: 2020 })).toBeLessThan(sortKey({ y: 2020, m: 1 }));
    expect(sortKey({ y: 2020, m: 12 })).toBeLessThan(sortKey({ y: 2021 }));
    expect(precisionOf({ y: 2020, m: 3 })).toBe('month');
  });
  it('次の記念日まで（2/29 はうるう年以外 2/28）', () => {
    expect(daysUntilNext({ m: 12, d: 6 }, new Date(2026, 11, 6))).toBe(0);
    expect(daysUntilNext({ m: 12, d: 7 }, new Date(2026, 11, 6))).toBe(1);
    expect(daysUntilNext({ m: 1, d: 1 }, new Date(2026, 11, 31))).toBe(1);
    expect(daysUntilNext({ m: 2, d: 29 }, new Date(2027, 1, 1))).toBe(27);
    expect(daysUntilNext({ y: 2020 }, new Date(2026, 0, 1))).toBeNull();
  });
  it('おむかえからの長さ', () => {
    expect(roughSince({ y: 2024, m: 12, d: 6 }, new Date(2026, 11, 6))).toBe('2年');
    expect(roughSince({ y: 2024 }, new Date(2026, 11, 6))).toBe('2年ぐらい');
    expect(roughSince({}, new Date())).toBeNull();
  });
});

describe('関係の向き', () => {
  const kid = plush('kid', 1, {}, { gender: '女の子' });
  it('お父さん：子から見るとお父さん、親から見ると むすめ', () => {
    const r = rel('r', 'papa', 'kid', 'father');
    expect(labelFromViewpoint(r, 'kid')).toBe('お父さん');
    expect(labelFromViewpoint(r, 'papa', kid)).toBe('むすめ');
    expect(labelFromViewpoint(r, 'papa', plush('x', 2))).toBe('子ども');
  });
  it('お姉ちゃん・先生・あこがれ', () => {
    expect(labelFromViewpoint(rel('r', 'a', 'b', 'olderSister'), 'a', plush('b', 2, {}, { gender: '男の子' }))).toBe('弟');
    expect(labelFromViewpoint(rel('r', 'a', 'b', 'teacher'), 'a')).toBe('せいと');
    expect(labelFromViewpoint(rel('r', 'a', 'b', 'admire'), 'a')).toBe('ファン');
    expect(labelFromViewpoint(rel('r', 'a', 'b', 'twin'), 'a')).toBe('ふたご');
  });
  it('自由ラベル', () => {
    expect(relationLabel(rel('r', 'a', 'b', 'other', 'おとなりさん'))).toBe('おとなりさん');
  });
});

describe('矛盾の警告', () => {
  const name = (id: string) => id;
  it('自分どうし・重複は保存しない（error）', () => {
    expect(checkRelation({ from: 'a', to: 'a', type: 'friend' }, [], name)[0].level).toBe('error');
    expect(checkRelation({ from: 'b', to: 'a', type: 'friend' }, [rel('1', 'a', 'b', 'friend')], name)[0].level).toBe('error');
  });
  it('お父さんが2人・親子の循環・親子ときょうだいの重なりは warn', () => {
    const ex = [rel('1', 'p1', 'c', 'father'), rel('2', 'c', 'g', 'father')];
    expect(checkRelation({ from: 'p2', to: 'c', type: 'father' }, ex, name).some((w) => w.level === 'warn' && w.message.includes('お父さん'))).toBe(true);
    expect(checkRelation({ from: 'g', to: 'p1', type: 'mother' }, ex, name).some((w) => w.message.includes('おたがいの 親'))).toBe(true);
    expect(isAncestor('p1', 'g', ex)).toBe(true);
    expect(checkRelation({ from: 'p1', to: 'c', type: 'sibling' }, ex, name).some((w) => w.message.includes('親子'))).toBe(true);
  });
  it('年上の食いちがい', () => {
    const ex = [rel('1', 'a', 'b', 'olderBrother')];
    expect(checkRelation({ from: 'b', to: 'a', type: 'olderSister' }, ex, name).length).toBe(1);
    expect(checkRelation({ from: 'b', to: 'a', type: 'youngerBrother' }, ex, name).length).toBe(0);
  });
  it('ちがう種類なら同じ組に足せる', () => {
    expect(checkRelation({ from: 'a', to: 'b', type: 'sameTeam' }, [rel('1', 'a', 'b', 'twin')], name)).toEqual([]);
  });
});

describe('おまかせ提案', () => {
  const s = buildSample(1, new Date(2026, 11, 6));
  it('関係がある組には提案しない・確定した関係を変えない', () => {
    const before = JSON.stringify(s.relations);
    const frozen = Object.freeze(s.relations.map((r) => Object.freeze({ ...r })));
    const sug = suggestRelations(s.plushies, frozen, { seed: 1, max: 20 });
    expect(sug.length).toBeGreaterThan(0);
    const taken = new Set(s.relations.map((r) => [r.from, r.to].sort().join('|')));
    for (const x of sug) expect(taken.has([x.from, x.to].sort().join('|'))).toBe(false);
    expect(JSON.stringify(s.relations)).toBe(before);
  });
  it('却下した組は出さない', () => {
    const first = suggestRelations(s.plushies, s.relations, { seed: 3 });
    const rejected = first.map((x) => [x.from, x.to].sort().join('|'));
    const again = suggestRelations(s.plushies, s.relations, { seed: 3, rejectedPairs: rejected });
    for (const x of again) expect(rejected).not.toContain([x.from, x.to].sort().join('|'));
  });
  it('同じ種なら同じ結果', () => {
    expect(suggestRelations(s.plushies, s.relations, { seed: 9 })).toEqual(suggestRelations(s.plushies, s.relations, { seed: 9 }));
  });
  it('理由：食べもの・せいかく・はんたい・同じしゅるい', () => {
    expect(bestCandidate(plush('a', 1, {}, { likeFoods: ['ケーキ'] }), plush('b', 2, {}, { likeFoods: ['ケーキ'] }))?.type).toBe('friend');
    expect(bestCandidate(plush('a', 1, {}, { personality: ['やさしい', 'げんき'] }), plush('b', 2, {}, { personality: ['やさしい', 'げんき'] }))?.type).toBe('bestFriend');
    expect(bestCandidate(plush('a', 1, {}, { personality: ['のんびり'] }), plush('b', 2, {}, { personality: ['せっかち'] }))?.type).toBe('rival');
    const sib = bestCandidate(plush('a', 2, { species: 'クマ', welcomeDate: { y: 2022 } }), plush('b', 1, { species: 'クマ', welcomeDate: { y: 2020 } }, { gender: '女の子' }));
    expect(sib).toMatchObject({ type: 'olderSister', from: 'b', to: 'a' });
  });
  it('プロフィールが空でもランダムで少し提案する', () => {
    const ps = [1, 2, 3, 4, 5].map((i) => plush('p' + i, i));
    const sug = suggestRelations(ps, [], { seed: 5, max: 8 });
    expect(sug.length).toBeGreaterThan(0);
    expect(sug.every((x) => x.score < 1)).toBe(true);
  });
});

describe('レイアウト', () => {
  it('写真が重ならない（10・50・100体）', () => {
    for (const n of [10, 50, 100]) {
      const m = buildMany(n);
      const pos = forceLayout(m.plushies.map((p) => p.id), m.relations);
      expect(Object.keys(pos).length).toBe(n);
      expect(minDistance(pos)).toBeGreaterThan(80);
    }
  });
  it('木の形のつながりは交差がほとんどない', () => {
    const m = buildMany(30);
    const pos = forceLayout(m.plushies.map((p) => p.id), m.relations);
    expect(countCrossings(pos, m.relations)).toBeLessThanOrEqual(2);
  });
  it('動かした位置は守る', () => {
    const s = buildSample(1);
    const ids = s.plushies.map((p) => p.id);
    const pos = forceLayout(ids, s.relations, { [ids[0]]: { x: 999, y: -999 } });
    expect(pos[ids[0]]).toEqual({ x: 999, y: -999 });
  });
  it('家けいず：親が子より上・きょうだいは同じ段', () => {
    const rels = [rel('1', 'gp', 'p', 'father'), rel('2', 'p', 'c1', 'mother'), rel('3', 'c1', 'c2', 'olderSister'), rel('4', 'x', 'y', 'father'), rel('5', 'y', 'x', 'father')];
    const pos = familyLayout(['gp', 'p', 'c1', 'c2', 'x', 'y'], rels);
    expect(pos.gp.y).toBeLessThan(pos.p.y);
    expect(pos.p.y).toBeLessThan(pos.c1.y);
    expect(pos.c1.y).toBe(pos.c2.y);
    expect(Number.isFinite(pos.x.y) && Number.isFinite(pos.y.y)).toBe(true); // 循環しても止まる
  });
});

describe('ずかん', () => {
  const ps = [
    plush('a', 1, { name: 'ももちゃん', welcomeDate: { y: 2020 }, birthday: { m: 5, d: 1 }, createdAt: '2026-01-01', species: 'ウサギ', favorite: true }),
    plush('b', 2, { name: 'あおくん', welcomeDate: {}, birthday: { m: 1, d: 3 }, createdAt: '2026-03-01', species: 'クマ', groups: ['ベッド'] }),
    plush('c', 3, { name: 'クマきち', welcomeDate: { y: 2019, m: 4 }, birthday: {}, createdAt: '2026-02-01', species: 'クマ' }),
  ];
  it('並べ替え', () => {
    expect(sortPlushies(ps, 'welcome').map((p) => p.id)).toEqual(['c', 'a', 'b']);
    expect(sortPlushies(ps, 'newest').map((p) => p.id)).toEqual(['b', 'c', 'a']);
    expect(sortPlushies(ps, 'name').map((p) => p.id)).toEqual(['b', 'c', 'a']);
    expect(sortPlushies(ps, 'birthday').map((p) => p.id)).toEqual(['b', 'a', 'c']);
  });
  it('しぼりこみ（かな・カナを同じに）', () => {
    expect(filterPlushies(ps, { query: 'くま' }).map((p) => p.id).sort()).toEqual(['b', 'c']);
    expect(filterPlushies(ps, { favoriteOnly: true }).map((p) => p.id)).toEqual(['a']);
    expect(filterPlushies(ps, { group: 'ベッド' }).map((p) => p.id)).toEqual(['b']);
    expect(groupBySpecies(ps)[0]).toMatchObject({ key: 'クマ' });
  });
});

describe('村の情報', () => {
  const s = buildSample(1, new Date(2026, 11, 6));
  it('今日のしゅやくは同じ日なら同じ・たんじょう日の子が優先', () => {
    const d = new Date(2026, 5, 10);
    expect(todaysStar(s.plushies, d)?.id).toBe(todaysStar([...s.plushies].reverse(), d)?.id);
    expect(todaysStar(s.plushies, new Date(2026, 2, 12))?.name).toBe('くまきち');
  });
  it('近い記念日', () => {
    const up = upcomingDays(s.plushies, new Date(2026, 2, 1), 30);
    expect(up.find((u) => u.plush.name === 'くまきち' && u.kind === 'birthday')?.days).toBe(11);
    expect(up.find((u) => u.plush.name === 'くまきち' && u.kind === 'welcome')?.years).toBe(7);
  });
  it('ニュースは登録情報だけから（架空の出来事を入れない）', () => {
    const news = todaysNews(s.plushies, s.relations, new Date(2026, 2, 12));
    expect(news[0].text).toContain('くまきち');
    expect(news.every((n) => n.kind === 'real')).toBe(true);
  });
});
