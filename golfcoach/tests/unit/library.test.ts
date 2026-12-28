import { describe, expect, it } from 'vitest';
import { adviseByRules, retrieve } from '../../src/core/engine';
import { addLibrary, LIBRARY_COACHES } from '../../src/core/library';
import { LIBRARY_VERSION, LIES } from '../../src/core/options';
import { approvalProblem, deleteCard, deleteCoach, emptyData, saveCard } from '../../src/core/ops';
import { seedData } from '../../src/core/seed';
import { AppData, Questionnaire } from '../../src/core/types';

const q = (x: object = {}) => Questionnaire.parse({
  handed: 'right', level: '', score: '', club: 'ドライバー', theme: 'shot', misses: [], startDir: '不明', curve: '不明', frequency: '不明',
  distance: '', carryRun: '', conditions: '', thought: '', tried: '', change: '', detail: '', pain: false, ...x,
});
const top = (coach: string, x: object) => retrieve(seedData().cards, coach, q(x))[0]?.id;

describe('標準の資料', () => {
  const d = seedData();
  it('形が正しく、全カードに同じコーチの確認済み記事がある', () => {
    AppData.parse(d);
    expect(d.coaches.map((c) => c.displayName)).toEqual(['三浦桃香', 'てらゆー', '侍伊織']);
    expect(new Set(d.cards.map((c) => c.id)).size).toBe(d.cards.length);
    for (const c of d.cards) {
      expect(approvalProblem(d, c), c.id).toBeNull();
      expect(c.recommendedAction, c.id).not.toBe('');
      expect(c.summary.length, c.id).toBeLessThanOrEqual(110); // 長い書き写しをしない
    }
    for (const s of d.sources) {
      expect(s.url).toMatch(/^https:\/\/(www\.descente\.co\.jp|shueisha\.online|www\.golfdigest-minna\.jp)\//);
      expect(d.cards.some((c) => c.sourceId === s.id), s.id).toBe(true);
    }
  });
  it('同じ悩みでも、コーチごとに別の答えになる', () => {
    expect(top('coach-1', { misses: ['スライス'] })).toBe('lib-m-slice');
    expect(top('coach-2', { misses: ['スライス'] })).toBe('lib-t-slice-turn');
    for (const c of LIBRARY_COACHES) expect(retrieve(d.cards, c.id, q({ misses: ['スライス'] })).every((x) => x.coachId === c.id)).toBe(true);
  });
  it('三浦桃香・てらゆーは主なミスに答えられる', () => {
    for (const m of ['スライス', '引っかけ', 'ダフリ', 'トップ', 'シャンク', '飛距離不足', '方向不安定']) {
      expect(adviseByRules(d, 'coach-1', q({ misses: [m] })).cautions.join(), m).not.toContain('直接答える資料');
    }
    for (const m of ['スライス', 'ダフリ', 'トップ', '飛距離不足', '方向不安定']) {
      expect(adviseByRules(d, 'coach-2', q({ misses: [m] })).cautions.join(), m).not.toContain('直接答える資料');
    }
  });
  it('場所を選ぶと、その場所の打ち方がいちばん上に出る', () => {
    expect(top('coach-1', { lies: ['左足下がり'], misses: ['トップ'] })).toBe('lib-m-downhill');
    expect(top('coach-2', { theme: 'approach', lies: ['バンカーの目玉'] })).toBe('lib-t-bunker-plugged');
    expect(top('coach-2', { theme: 'approach', lies: ['バンカーでアゴが高い'] })).toBe('lib-t-bunker-high');
    expect(top('coach-2', { theme: 'approach', lies: ['バンカー'] })).toBe('lib-t-bunker');
    for (const l of LIES) expect(d.cards.some((c) => c.conditionTags.some((t) => l.includes(t))), l).toBe(true);
  });
  it('平らな所では、傾斜やラフの指導を出さない', () => {
    expect(retrieve(d.cards, 'coach-1', q({ misses: ['ダフリ'] })).some((c) => c.conditionTags.length)).toBe(false);
  });
  it('直接の資料がないときは、基本の指導だと断る', () => {
    const a = adviseByRules(d, 'coach-3', q({ misses: ['ダフリ'] }));
    expect(a.evidenceCoverage).toBe('資料あり');
    expect(a.cautions.join()).toContain('直接答える資料はまだありません');
    expect(adviseByRules(d, 'coach-1', q({ theme: 'putting', club: 'パター', misses: ['ショート'] })).evidenceCoverage).toBe('不足');
  });
  it('左打ちには、左右を入れ替えるよう伝える', () => {
    expect(adviseByRules(d, 'coach-1', q({ handed: 'left', misses: ['スライス'] })).cautions[0]).toContain('左右を入れ替え');
  });
});

describe('標準の資料の追加', () => {
  it('前の版のデータに足し、利用者のものは変えない', () => {
    const seeded = seedData();
    const old = { ...emptyData(), coaches: seeded.coaches.map((c) => ({ ...c, officialUrl: '', description: '自分のメモ' })), settings: { last: null, focus: null, library: 0 } };
    const next = addLibrary(old);
    expect(next.cards.length).toBe(seeded.cards.length);
    expect(next.coaches[2]).toMatchObject({ description: '自分のメモ', officialUrl: 'https://www.youtube.com/@iorinosato' });
    expect(next.settings.library).toBe(LIBRARY_VERSION);
    expect(addLibrary(next)).toBe(next);
  });
  it('消したものは勝手に戻らない。「戻す」では戻り、直したカードは残る', () => {
    let d = seedData();
    d = deleteCard(deleteCoach(d, 'coach-3'), 'lib-m-slice');
    d = saveCard(d, { ...d.cards.find((c) => c.id === 'lib-m-fat')!, summary: '直した要約' });
    expect(addLibrary(d)).toBe(d);
    const back = addLibrary(d, true);
    expect(back.cards.length).toBe(seedData().cards.length);
    expect(back.coaches.length).toBe(3);
    expect(back.cards.find((c) => c.id === 'lib-m-fat')!.summary).toBe('直した要約');
  });
});
