// まなぶ：レッスンの 形・声が そろっているか・保存データ
import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { clockAt, countLine, haiText, karaokeParts, lessonLines, LESSONS, tapCap, tapLine, tapReading, type ClockStep, type TapStep } from '../../src/learn/lessons';
import { pieceId } from '../../src/voice/speech';
import { emptyData, validate } from '../../src/store/data';
import { pourReading } from '../../src/ui/LearnVisuals';

describe('レッスン', () => {
  it('id は かさならない・問題の 答えは えらべる', () => {
    expect(new Set(LESSONS.map((l) => l.id)).size).toBe(LESSONS.length);
    for (const l of LESSONS) {
      expect(l.steps.length).toBeGreaterThanOrEqual(5);
      const quiz = l.steps.filter((s) => s.t === 'quiz');
      expect(quiz.length).toBeGreaterThanOrEqual(2);
      for (const s of quiz) {
        expect(s.choices).toContain(s.answer);
        expect(new Set(s.choices).size).toBe(s.choices.length);
      }
      // れんだで 上限まで いっても ちょうどに ならない（すぎることが できる）
      for (const s of l.steps) if (s.t === 'pour' || s.t === 'clock' || s.t === 'tape') expect(s.target).toBeLessThan(tapCap(s));
    }
  });
  it('数え方（1ぱい・2はい・3ばい）と 入れた かさの 読み', () => {
    expect([1, 2, 3, 6, 8, 10].map(haiText)).toEqual(['1ぱい', '2はい', '3ばい', '6ぱい', '8ぱい', '10ぱい']);
    expect(countLine('10mL', 4).text).toBe('40 mL');
    const s = LESSONS.flatMap((l) => l.steps).find((x) => x.t === 'pour' && x.base === 1)!;
    if (s.t !== 'pour') throw new Error('pour');
    expect(pourReading(s, 0)).toBe('1 L');
    expect(pourReading(s, 4)).toBe('1 L 4 dL');
    expect(pourReading(s, 10)).toBe('2 L');
    expect(pourReading(s, 11)).toBe('あふれた！');
  });
  it('水・時計・長さの レッスンが ある', () => {
    for (const w of ['water', 'clock', 'length']) expect(LESSONS.filter((l) => l.world === w).length).toBeGreaterThanOrEqual(3);
  });
  it('時計：5分ずつ すすむ・ひと回りで 1時間', () => {
    const steps = LESSONS.flatMap((l) => l.steps).filter((x): x is TapStep => x.t === 'clock');
    const round = steps.find((x) => x.target === 12) as ClockStep;
    expect(tapReading(round, 0)).toBe('3時');
    expect(tapReading(round, 4)).toBe('3時20分');
    expect(tapReading(round, 12)).toBe('4時');
    expect(tapLine(round, 12).text).toBe('60分');
    expect(clockAt(round, 6)).toEqual({ h: 3, m: 30 });
  });
  it('長さ：1 mm ずつ・10 cm ずつ のばす', () => {
    const tapes = LESSONS.flatMap((l) => l.steps).filter((x): x is TapStep => x.t === 'tape');
    const mm = tapes.find((x) => x.t === 'tape' && x.unit === 'mm' && !x.base)!;
    const cmmm = tapes.find((x) => x.t === 'tape' && x.base === 30)!;
    const m = tapes.find((x) => x.t === 'tape' && x.unit === 'cm10')!;
    expect([1, 9, 10].map((n) => tapReading(mm, n))).toEqual(['1 mm', '9 mm', '1 cm']);
    expect([0, 7, 10].map((n) => tapReading(cmmm, n))).toEqual(['3 cm', '3 cm 7 mm', '4 cm']);
    expect([3, 10].map((n) => tapReading(m, n))).toEqual(['30 cm', '1 m']);
  });
  it('ききとり：答えと ちがう 方が ある・1つの レッスンに 1つ いじょう', () => {
    for (const l of LESSONS) {
      const checks = l.steps.flatMap((x) => (x.t === 'say' && x.check ? [x.check] : []));
      expect(checks.length, l.id).toBeGreaterThanOrEqual(1);
      for (const c of checks) expect(c.answer).not.toBe(c.wrong);
    }
  });
  it('カラオケの 区切り：「1 L」は わけない・読む 長さで わりふる', () => {
    const parts = karaokeParts('こんどは 1\u00a0L ます。');
    expect(parts.map((p) => p.word)).toEqual(['こんどは', ' ', '1\u00a0L', ' ', 'ます。']);
    expect(parts[1].w).toBe(0);
    expect(parts[2].w).toBeGreaterThan(parts[4].w - 1);
  });
  it('読み（read）は ひらがな・カタカナ・記号だけ（たんいの 記号を 入れない）', () => {
    for (const l of lessonLines()) if (l.read) expect(l.read, l.text).not.toMatch(/[A-Za-z]/);
  });
});

const MANIFEST = 'public/voice/manifest.json';
describe.skipIf(!existsSync(MANIFEST))('まなぶの 声', () => {
  it('どの 文も 読める', () => {
    const ids = new Set<string>(JSON.parse(readFileSync(MANIFEST, 'utf8')).ids);
    const missing = lessonLines().filter((l) => !ids.has(pieceId(l.text))).map((l) => l.text);
    expect(missing).toEqual([]);
  });
});

describe('保存データ', () => {
  it('おわった レッスンを のこす・古い データも 読める', () => {
    const d = { ...emptyData(), lessons: ['water-l', 'water-l', 'water-dl'] };
    expect(validate(JSON.parse(JSON.stringify(d))).lessons).toEqual(['water-l', 'water-dl']);
    const old = JSON.parse(JSON.stringify(emptyData()));
    delete old.lessons;
    expect(validate(old).lessons).toEqual([]);
    expect(() => validate({ ...old, lessons: 'x' })).toThrow();
  });
});
