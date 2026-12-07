// フェーズ2のロジック：カレンダー・れきし・ルーレット・クイズ・思い出
import 'fake-indexeddb/auto';
import { describe, it, expect } from 'vitest';
import { buildSample, buildMany } from '../../src/data/sample';
import { blankPlush, type Memory, type Plush, type Relation, type Voice } from '../../src/data/types';
import { marksOfMonth, monthGrid, todaysCelebrations, welcomeAges } from '../../src/logic/calendar';
import { buildTimeline, filterTimeline, groupByYear, timelineDate, villageStats } from '../../src/logic/timeline';
import { drawPlushes, splitTeams, weightOf, lastPicked, drawPool } from '../../src/logic/draw';
import { availableCount, judge, longestStreak, makeQuiz, strictWelcomeOrder, type QuizData } from '../../src/logic/quiz';
import { groupByPlace, hasLocation, memoriesOf, sortMemories, filterMemories } from '../../src/logic/memories';
import { todaysStar, todaysNews } from '../../src/logic/village';
import { makeRng } from '../../src/logic/random';
import { labelFromViewpoint } from '../../src/logic/relations';

const plush = (id: string, patch: Partial<Plush> = {}): Plush => ({
  ...blankPlush(),
  id,
  residentNo: Number(id.replace(/\D/g, '')) || 1,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '',
  name: id,
  ...patch,
});

describe('おいわい広場（カレンダー）', () => {
  it('月の表は 日曜はじまり。2026年12月は 火曜から 31日', () => {
    const g = monthGrid(2026, 12);
    expect(g[0].slice(0, 3)).toEqual([null, null, 1]);
    expect(g.flat().filter((x) => x !== null).length).toBe(31);
    expect(g.every((w) => w.length === 7)).toBe(true);
  });

  it('たんじょう日・おむかえきねん日・思い出が その日に のる', () => {
    const s = buildSample(1);
    const march = marksOfMonth(s.plushies, s.memories, 2026, 3);
    const d12 = march.get(12)!;
    expect(d12.some((m) => m.kind === 'birthday' && m.title.includes('くまきち'))).toBe(true);
    expect(d12.find((m) => m.kind === 'welcome')!.years).toBe(7); // 2019 → 2026
    const mar2025 = marksOfMonth(s.plushies, s.memories, 2025, 3);
    expect(mar2025.get(12)!.some((m) => m.kind === 'memory')).toBe(true);
    // 年月だけの おむかえ（ぱんちゃん 2020年7月）は きねん日に しない
    expect([...marksOfMonth(s.plushies, [], 2026, 7).values()].flat().filter((m) => m.kind === 'welcome')).toEqual([]);
  });

  it('2/29 うまれは うるう年でない年は 2/28 に おいわい', () => {
    const p = plush('p1', { birthday: { m: 2, d: 29 } });
    expect(marksOfMonth([p], [], 2027, 2).get(28)![0].kind).toBe('birthday');
    expect(marksOfMonth([p], [], 2028, 2).get(29)![0].kind).toBe('birthday');
  });

  it('今日の おいわい（たんじょう日と おむかえ1年いじょう）', () => {
    const s = buildSample(1);
    const c = todaysCelebrations(s.plushies, new Date(2026, 2, 12));
    expect(c.map((x) => x.kind).sort()).toEqual(['birthday', 'welcome']);
    expect(c.find((x) => x.kind === 'welcome')!.years).toBe(7);
    // おむかえ その日（0年）は きねん日では ない
    expect(todaysCelebrations([plush('p1', { welcomeDate: { y: 2026, m: 3, d: 12 } })], new Date(2026, 2, 12))).toEqual([]);
  });

  it('おうちに来てからの日数は 長い順、分からない子は さいご', () => {
    const list = welcomeAges([plush('p1', { welcomeDate: { y: 2025 } }), plush('p2', { welcomeDate: { y: 2020, m: 1, d: 1 } }), plush('p3', { welcomeDate: { y: 2024, m: 1, d: 1 } })], new Date(2026, 0, 1));
    expect(list.map((x) => x.plush.id)).toEqual(['p2', 'p3', 'p1']);
    expect(list[0].days).toBe(2192);
  });
});

describe('れきし（年表）', () => {
  const s = buildSample(1);
  const items = buildTimeline({ ...s });

  it('おむかえ・思い出・かんけい・できごとが 古い順に ならび、分からないものは さいご', () => {
    expect(items[0].plushIds).toContain('sample-kumao'); // 2015年（年だけ）
    const kinds = new Set(items.map((i) => i.kind));
    for (const k of ['welcome', 'outing', 'memory', 'relation', 'event']) expect(kinds.has(k as never)).toBe(true);
    const keys = items.filter((i) => i.date.y).map((i) => i.date.y! * 10000 + (i.date.m ?? 0) * 100 + (i.date.d ?? 0));
    expect([...keys].sort((a, b) => a - b)).toEqual(keys);
  });

  it('日付が はっきりしないものは「ごろ」「わからない」と 分かる', () => {
    const kumao = items.find((i) => i.id === 'w-sample-kumao')!;
    expect(kumao.approx).toBe(true);
    expect(timelineDate(kumao)).toBe('2015年ごろ');
    const t = buildTimeline({ plushies: [plush('p1')], relations: [], memories: [], events: [] });
    expect(timelineDate(t[0])).toBe('日にちは わからない');
    expect(groupByYear(t)[0].year).toBeNull();
  });

  it('年・月・ぬいぐるみで しぼりこめる', () => {
    expect(filterTimeline(items, { year: 2024 }).every((i) => i.date.y === 2024)).toBe(true);
    expect(filterTimeline(items, { year: 2024, month: 8 }).map((i) => i.id)).toContain('m-sample-mem-sea');
    const penta = filterTimeline(items, { plushId: 'sample-penta' });
    expect(penta.length).toBeGreaterThan(2);
    expect(penta.every((i) => i.plushIds.includes('sample-penta'))).toBe(true);
  });

  it('村の きろく：さいしょ・新しい・いちばん長い・年ごとの数', () => {
    const st = villageStats(s.plushies, 2026);
    expect(st.firstResident!.name).toBe('くまきち'); // 村人ばんごう 1
    expect(st.newest!.name).toBe('ふわり');
    expect(st.longest!.name).toBe('くまお');
    expect(st.longestApprox).toBe(true);
    expect(st.population[0]).toEqual({ year: 2015, total: 1, added: 1 });
    expect(st.population[st.population.length - 1]).toEqual({ year: 2026, total: 10, added: 0 });
    expect(st.unknownYear).toBe(0);
  });
});

describe('ルーレット', () => {
  const ids = ['a', 'b', 'c', 'd', 'e', 'f'];

  it('同じ子は 2 回 出ない。人数より 多くは えらばない', () => {
    const rng = makeRng(1);
    for (let i = 0; i < 50; i++) {
      const r = drawPlushes(ids, 3, 'random', [], rng);
      expect(new Set(r).size).toBe(3);
    }
    expect(drawPlushes(ids, 10, 'random', [], rng).length).toBe(6);
    expect(drawPlushes([], 2, 'random', [], rng)).toEqual([]);
  });

  it('「さいきん えらばれていない子」モードでは、さっき えらばれた子が 出にくい', () => {
    const now = Date.parse('2026-12-07T12:00:00Z');
    const history = [{ id: 'h', at: '2026-12-07T11:00:00Z', purpose: 'play', plushIds: ['a', 'b', 'c', 'd', 'e'] }];
    const last = lastPicked(history);
    expect(weightOf('f', 'fair', last, now)).toBeGreaterThan(weightOf('a', 'fair', last, now) * 20);
    const rng = makeRng(7);
    let f = 0;
    for (let i = 0; i < 300; i++) if (drawPlushes(ids, 1, 'fair', history, rng, now)[0] === 'f') f++;
    expect(f).toBeGreaterThan(250);
    // 完全ランダムなら だいたい 1/6
    let g = 0;
    for (let i = 0; i < 600; i++) if (drawPlushes(ids, 1, 'random', history, rng, now)[0] === 'f') g++;
    expect(g).toBeGreaterThan(60);
    expect(g).toBeLessThan(150);
  });

  it('チーム分けは 人数の ちがいが 1 にんまで、ぜんいん どこかの チーム', () => {
    const t = splitTeams(['a', 'b', 'c', 'd', 'e'], 2, makeRng(3));
    expect(t.map((x) => x.length).sort()).toEqual([2, 3]);
    expect(t.flat().sort()).toEqual(['a', 'b', 'c', 'd', 'e']);
    expect(splitTeams(['a'], 3, makeRng(3))).toEqual([['a']]);
  });

  it('外した子は 抽選に 出ない', () => {
    const s = buildSample(1);
    const pool = drawPool(s.plushies, ['sample-kumakichi']);
    expect(pool.length).toBe(9);
    expect(pool.some((p) => p.id === 'sample-kumakichi')).toBe(false);
  });

  it('ルーレットで きめた しゅやくは その日だけ', () => {
    const s = buildSample(1);
    const day = new Date(2026, 11, 7);
    expect(todaysStar(s.plushies, day, { day: '2026-12-07', id: 'sample-fuwari' })!.name).toBe('ふわり');
    expect(todaysStar(s.plushies, new Date(2026, 11, 8), { day: '2026-12-07', id: 'sample-fuwari' })).toEqual(todaysStar(s.plushies, new Date(2026, 11, 8)));
  });
});

describe('うちの子クイズ', () => {
  const s = buildSample(1);
  const voices: Voice[] = [{ id: 'v1', plushId: 'sample-kumakichi', label: 'おはよう', mediaId: 'm-v1', durationMs: 1200, createdAt: '' }];
  const data: QuizData = { plushies: s.plushies, relations: s.relations, memories: s.memories, voices };

  it('正かいの はんてい', () => {
    const q = makeQuiz(data, 'photo', 1, 4, makeRng(1))[0];
    expect(q.kind).toBe('choice');
    if (q.kind !== 'choice') return;
    expect(judge(q, q.answer)).toBe(true);
    expect(judge(q, q.choices.find((c) => c.key !== q.answer)!.key)).toBe(false);
    const o = makeQuiz(data, 'order', 1, 4, makeRng(2))[0];
    if (o.kind !== 'order') throw new Error('order ではない');
    expect(judge(o, o.answer)).toBe(true);
    expect(judge(o, [...o.answer].reverse())).toBe(false);
    expect(judge(o, o.answer.slice(1))).toBe(false);
  });

  it('5問・10問。どの もんだいも 答えが 1 つで、えらぶ数が そろっている', () => {
    for (let seed = 1; seed <= 40; seed++) {
      for (const n of [2, 4] as const) {
        const qs = makeQuiz(data, 'mix', 10, n, makeRng(seed));
        expect(qs.length).toBe(10);
        expect(new Set(qs.map((q) => q.id)).size).toBe(10);
        for (const q of qs) {
          if (q.kind === 'order') {
            expect(strictWelcomeOrder(q.answer.map((id) => s.plushies.find((p) => p.id === id)!))!.map((p) => p.id)).toEqual(q.answer);
            continue;
          }
          expect(q.choices.length).toBe(n);
          expect(new Set(q.choices.map((c) => c.key)).size).toBe(n);
          expect(new Set(q.choices.map((c) => c.label)).size).toBe(n);
          expect(q.choices.filter((c) => c.key === q.answer).length).toBe(1);
          checkUnambiguous(q);
        }
      }
    }
  });

  /** もんだいの いみから、ほかの えらびしが 正かいに ならないことを たしかめる */
  function checkUnambiguous(q: Extract<ReturnType<typeof makeQuiz>[number], { kind: 'choice' }>) {
    const byId = new Map(s.plushies.map((p) => [p.id, p]));
    const wrong = q.choices.filter((c) => c.key !== q.answer);
    if (q.format === 'profile' && q.subjectId) {
      const p = byId.get(q.subjectId)!;
      const all = [...p.character.likeFoods, ...p.character.hobbies, ...p.character.skills, ...p.character.likes];
      if (q.prompt.includes('どうぶつ')) expect(wrong.every((c) => c.label !== p.species)).toBe(true);
      else for (const c of wrong) expect(all.includes(c.label)).toBe(false);
    }
    if (q.format === 'relation') {
      const viewer = byId.get(q.subjectId!)!;
      const label = q.prompt.replace(`${viewer.name}の `, '').replace('は だれ？', '');
      for (const c of wrong) {
        const rels = s.relations.filter((r) => (r.from === viewer.id && r.to === c.key) || (r.to === viewer.id && r.from === c.key));
        expect(rels.some((r) => labelFromViewpoint(r, viewer.id, byId.get(c.key)) === label)).toBe(false);
      }
    }
    if (q.format === 'outing') {
      const m = s.memories.find((x) => q.id === `outing-${x.id}`)!;
      for (const c of wrong) expect(m.plushIds).not.toContain(c.key);
    }
    if (q.format === 'first') {
      const order = strictWelcomeOrder(q.choices.map((c) => byId.get(c.key)!))!;
      expect(order[0].id).toBe(q.answer);
    }
    if (q.format === 'who') {
      const v = q.prompt.match(/「(.+?)」/)![1];
      for (const c of wrong) {
        const p = byId.get(c.key)!;
        expect([...p.character.likeFoods, ...p.character.hobbies, ...p.character.skills, ...p.character.likes, p.character.catchphrase].includes(v)).toBe(false);
      }
    }
  }

  it('こえ当ては 声が あるときだけ。じょうほうが 少ないと むりに 出さない', () => {
    expect(availableCount(data, 'voice', 4)).toBe(1);
    expect(availableCount({ ...data, voices: [] }, 'voice', 4)).toBe(0);
    const two = [plush('p1', { name: 'あ' }), plush('p2', { name: 'い' })];
    expect(makeQuiz({ plushies: two, relations: [], memories: [], voices: [] }, 'mix', 5, 4, makeRng(1))).toEqual([]);
    // 名前が 同じ子は 名前で えらぶ もんだいに しない
    const same = [plush('p1', { name: 'くま', mainPhotoId: 'x1' }), plush('p2', { name: 'くま', mainPhotoId: 'x2' }), plush('p3', { name: 'うさ', mainPhotoId: 'x3' }), plush('p4', { name: 'ねこ', mainPhotoId: 'x4' })];
    expect(makeQuiz({ plushies: same, relations: [], memories: [], voices: [] }, 'photo', 5, 2, makeRng(1)).every((q) => q.kind === 'choice' && !q.choices.some((c) => c.label === 'くま'))).toBe(true);
  });

  it('お姉ちゃんが 2 にん いるときの「お姉ちゃんは だれ？」は 出さない', () => {
    const ps = ['a', 'b', 'c', 'd', 'e'].map((x, i) => plush('p' + (i + 1), { name: x }));
    const rels: Relation[] = [
      { id: 'r1', from: 'p2', to: 'p1', type: 'olderSister', source: 'manual', createdAt: '' },
      { id: 'r2', from: 'p3', to: 'p1', type: 'olderSister', source: 'manual', createdAt: '' },
      { id: 'r3', from: 'p4', to: 'p5', type: 'father', source: 'manual', createdAt: '' },
    ];
    const qs = makeQuiz({ plushies: ps, relations: rels, memories: [], voices: [] }, 'relation', 10, 2, makeRng(1));
    expect(qs.map((q) => q.prompt)).toEqual(['eの お父さんは だれ？']);
  });

  it('おむかえの日が 重なる（年だけ と 同じ年）子は じゅんばんを きかない', () => {
    const a = plush('p1', { welcomeDate: { y: 2020 } });
    const b = plush('p2', { welcomeDate: { y: 2020, m: 5, d: 1 } });
    const c = plush('p3', { welcomeDate: { y: 2021, m: 1 } });
    expect(strictWelcomeOrder([a, b])).toBeNull();
    expect(strictWelcomeOrder([c, a])!.map((p) => p.id)).toEqual(['p1', 'p3']);
  });

  it('れんぞく正かい', () => {
    expect(longestStreak([true, true, false, true, true, true, false])).toBe(3);
    expect(longestStreak([])).toBe(0);
  });

  it('100 体でも すぐ 作れる', () => {
    const m = buildMany(100);
    const t = performance.now();
    const qs = makeQuiz({ plushies: m.plushies, relations: m.relations, memories: [], voices: [] }, 'mix', 10, 4, makeRng(5));
    expect(qs.length).toBe(10);
    expect(performance.now() - t).toBeLessThan(1500);
  });
});

describe('思い出', () => {
  const s = buildSample(1);
  it('新しい順。日付が 分からないものは さいご', () => {
    const m: Memory = { ...s.memories[0], id: 'x', date: {} };
    const sorted = sortMemories([m, ...s.memories]);
    expect(sorted[0].id).toBe('sample-mem-picnic');
    expect(sorted[sorted.length - 1].id).toBe('x');
  });
  it('地図に 出せるのは 緯度・経度が あるものだけ', () => {
    expect(s.memories.filter(hasLocation).length).toBe(3);
    expect(groupByPlace(s.memories).length).toBe(3);
  });
  it('ぬいぐるみごとの おでかけ', () => {
    expect(memoriesOf(s.memories, 'sample-penta').map((m) => m.id)).toEqual(['sample-mem-sea', 'sample-mem-zoo']);
    expect(filterMemories(s.memories, { eventType: 'りょこう' }).length).toBe(1);
  });
  it('思い出も 村の ニュースに なる（ほんとうの できごと）', () => {
    const fresh = { ...s.memories[0], createdAt: new Date().toISOString() };
    const news = todaysNews(s.plushies, [], new Date(), 5, [fresh]);
    expect(news.some((n) => n.id === 'm-' + fresh.id && n.kind === 'real')).toBe(true);
  });
});
