import { describe, expect, it } from 'vitest';
import { adviseByRules, retrieve, rulesEngine, symptomsOf, validateAdvice, sourceLink } from '../../src/core/engine';
import { approvalProblem, blankCard, deleteCoach, deleteSource, draftsFromMemo, importCsv, importJson, saveCard, similarCards } from '../../src/core/ops';
import { seedData } from '../../src/core/seed';
import { AppData, type Questionnaire } from '../../src/core/types';

const q = (x: Partial<Questionnaire> = {}): Questionnaire => ({
  handed: 'right', level: '', score: '', club: 'ドライバー', theme: 'shot', misses: [], startDir: '不明', curve: '右', frequency: '不明',
  distance: '', carryRun: '', conditions: '', thought: '', tried: '', change: '', detail: '', pain: false, ...x,
});

describe('初期データ', () => {
  it('形が正しく、指定の3人は名前だけ（指導内容なし）', () => {
    const d = AppData.parse(seedData());
    expect(d.coaches.map((c) => c.displayName).slice(0, 3)).toEqual(['三浦桃香', 'てらゆー', '侍伊織']);
    for (const c of d.coaches.slice(0, 3)) {
      expect(d.cards.filter((x) => x.coachId === c.id)).toEqual([]);
      expect(d.sources.filter((x) => x.coachId === c.id)).toEqual([]);
      expect([c.officialUrl, c.description]).toEqual(['', '']);
    }
    expect(d.cards.every((c) => c.summary.startsWith('【テスト用】'))).toBe(true);
  });
});

describe('検索と回答', () => {
  it('利き打ちで曲がりの呼び方が変わる', () => {
    expect(symptomsOf(q({ curve: '右' }))).toContain('スライス');
    expect(symptomsOf(q({ curve: '右', handed: 'left' }))).toContain('フック');
    expect(symptomsOf(q({ curve: '不明', startDir: '左' }))).toContain('プル');
  });
  it('別のコーチのカードは混ざらない', () => {
    const d = seedData();
    expect(retrieve(d.cards, 'demo-a', q()).map((c) => c.id)).toEqual(['card-a1']);
    expect(retrieve(d.cards, 'demo-b', q()).map((c) => c.id)).toEqual(['card-b1']);
  });
  it('下書き・保管・条件外のカードは使わない', () => {
    const d = seedData();
    const only = (x: object) => retrieve([{ ...d.cards[0], ...x }], 'demo-a', q());
    expect(only({ status: 'draft' })).toEqual([]);
    expect(only({ status: 'archived' })).toEqual([]);
    expect(only({ clubTags: ['パター'] })).toEqual([]);
    expect(only({ avoidTags: ['スライス'] })).toEqual([]);
    expect(only({ topic: 'putting' })).toEqual([]);
  });
  it('資料がないと不足と返し、何も助言しない', () => {
    const a = adviseByRules(seedData(), 'coach-1', q());
    expect(a.evidenceCoverage).toBe('不足');
    expect([a.priorityAction, a.drill, a.hypotheses, a.sources]).toEqual([null, null, [], []]);
  });
  it('AI なしで根拠つきの回答になる。記載のない項目は不明', () => {
    const a = rulesEngine.advise(seedData(), 'demo-a', q({ curve: '不明', misses: ['ダフリ'], club: 'アイアン' }));
    expect(a.priorityAction?.sourceIds).toEqual(['card-a2']);
    expect(a.drill?.reps).toContain('不明');
    expect(a.followupQuestions.length).toBeLessThanOrEqual(3);
    expect(a.mode).toBe('rules');
  });
  it('痛みがあると練習を勧めない', () => {
    const a = adviseByRules(seedData(), 'demo-a', q({ pain: true }));
    expect(a.drill).toBeNull();
    expect(a.cautions[0]).toContain('痛み');
  });
  it('架空や別コーチの根拠 ID は拒否する', () => {
    const d = seedData();
    const cand = retrieve(d.cards, 'demo-a', q());
    const a = adviseByRules(d, 'demo-a', q());
    expect(validateAdvice(a, 'demo-a', cand)).not.toBeNull();
    for (const bad of ['nothing', 'card-b1']) expect(validateAdvice({ ...a, priorityAction: { text: 'x', sourceIds: [bad] } }, 'demo-a', cand)).toBeNull();
    expect(validateAdvice({ ...a, priorityAction: { text: 'x', sourceIds: [] } }, 'demo-a', cand)).toBeNull();
  });
  it('動画は開始秒つきのリンク。http 以外は保存できない', () => {
    const d = seedData();
    const s = { ...d.sources[0], type: '動画' as const, url: 'https://www.youtube.com/watch?v=abc', locator: { startSec: 90, endSec: null, note: '' } };
    expect(sourceLink(s)).toContain('t=90s');
    expect(AppData.safeParse({ ...d, sources: [{ ...s, url: 'javascript:alert(1)' }] }).success).toBe(false);
  });
});

describe('登録・取り込み・削除', () => {
  it('根拠のないカードや別コーチの資料は承認できない', () => {
    const d = seedData();
    const c = { ...blankCard('coach-1'), summary: 'x', status: 'approved' as const };
    expect(() => saveCard(d, c)).toThrow('資料');
    expect(() => saveCard(d, { ...c, sourceId: 'src-a' })).toThrow('別のコーチ');
    expect(approvalProblem({ ...d, sources: [{ ...d.sources[0], checkedAt: '' }] }, d.cards[0])).toContain('確認した日');
  });
  it('重複・矛盾の候補を出す', () => {
    const d = seedData();
    expect(similarCards(d, { ...d.cards[0], id: 'new' }).map((c) => c.id)).toEqual(['card-a1']);
  });
  it('CSV とメモは下書きになる。誤りがあれば何も登録しない', () => {
    const d = seedData();
    const r = importCsv(d, 'coach-1', 'title,url,type,startSec,topic,symptoms,summary\n資料1,https://example.com/,動画,30,shot,スライス|フック,"要約,その1"\n');
    expect(r.data.cards.at(-1)).toMatchObject({ status: 'draft', summary: '要約,その1', symptomTags: ['スライス', 'フック'] });
    expect(() => importCsv(d, 'coach-1', 'topic,summary\nshot,a\nxxx,b\n')).toThrow('3行目');
    expect(draftsFromMemo('coach-1', '', 'あ\n\nい').map((c) => c.status)).toEqual(['draft', 'draft']);
  });
  it('バックアップを戻せる。壊れたもの・つながりの誤りは取り込まない', () => {
    const d = seedData();
    const empty = deleteCoach(deleteCoach(d, 'demo-a'), 'demo-b');
    expect(empty.cards).toEqual([]);
    expect(importJson(empty, JSON.stringify(d)).cards.length).toBe(d.cards.length);
    expect(() => importJson(d, '{')).toThrow();
    expect(() => importJson(d, '{"app":"x"}')).toThrow();
    const wrong = { ...d, cards: [{ ...d.cards[0], sourceId: 'src-b' }] };
    expect(() => importJson(d, JSON.stringify(wrong))).toThrow('別のコーチ');
  });
  it('資料を消すとカードは下書きに戻る', () => {
    const d = deleteSource(seedData(), 'src-a');
    expect(d.cards.filter((c) => c.coachId === 'demo-a').every((c) => c.status === 'draft' && !c.sourceId)).toBe(true);
  });
});
