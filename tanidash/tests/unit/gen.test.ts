import { isPicSkill, PIC_SKILLS } from '../../src/core/pics';
import { describe, expect, it } from 'vitest';
import { buildCourse, buildDaily, COURSE_WORLDS, LEVELS, ALL_SKILLS, skillLevels, type DailyCandidate } from '../../src/gen';
import { correctResponse, isCorrect, type Question } from '../../src/core/question';
import { makeRng } from '../../src/core/rng';
import { CONFIG } from '../../src/config';

function checkQ(q: Question) {
  expect(q.prompt.length).toBeGreaterThan(0);
  expect(q.explain.answerText.length).toBeGreaterThan(0);
  expect(isCorrect(q, correctResponse(q))).toBe(true);
  if (q.kind === 'choice') {
    expect(q.choices.length).toBe(3);
    const labels = q.choices.map((c) => c.label);
    expect(new Set(labels).size).toBe(3); // 正解はひとつ
    for (let i = 0; i < 3; i++) if (i !== q.answer) expect(isCorrect(q, { kind: 'choice', index: i })).toBe(false);
  }
  if (q.kind === 'compare') for (const s of ['left', 'same', 'right'] as const) expect(isCorrect(q, { kind: 'compare', side: s })).toBe(s === q.answer);
  if (q.kind === 'order') {
    expect(new Set(q.items).size).toBe(q.items.length);
    expect([...q.answer].sort()).toEqual(q.items.map((_, i) => i));
  }
  if (q.kind === 'number') {
    expect(Number.isInteger(q.answer)).toBe(true);
    expect(q.answer).toBeGreaterThan(0);
  }
  if (q.kind === 'clockSet') {
    expect(q.target.m % q.step).toBe(0);
  }
  const text = JSON.stringify(q);
  expect(text).not.toMatch(/NaN|undefined|Infinity|\d\.\d/);
}

describe('問題生成（大量ランダム）', () => {
  for (const w of COURSE_WORLDS) for (const lv of LEVELS) {
    it(`${w} Lv${lv}：2000コース`, () => {
      for (let s = 1; s <= 2000; s++) {
        const qs = buildCourse(w, lv, s * 7919 + lv);
        expect(qs.length).toBe(CONFIG.QUESTIONS);
        expect(new Set(qs.map((q) => q.key)).size).toBe(qs.length);
        expect(qs[qs.length - 1].tier).toBe('boss');
        qs.forEach(checkQ);
      }
    });
  }

  it('すべての技能が各レベルで 3000回 作れる', () => {
    const rng = makeRng(42);
    for (const sk of ALL_SKILLS) for (const lv of LEVELS) for (let i = 0; i < 3000; i++) {
      const d = sk.gen(rng, lv);
      checkQ({ ...d, id: 'x', skill: sk.id, world: sk.world, level: lv, tier: 'basic' } as Question);
    }
  });

  it('いちばんやさしいレベル（Lv1）は すべて えらぶ問題（数の入力・針あわせなし）', () => {
    for (const w of COURSE_WORLDS) for (let s = 0; s < 500; s++) {
      for (const q of buildCourse(w, 1, s)) expect(['choice', 'compare', 'order']).toContain(q.kind);
    }
    const rng = makeRng(7);
    for (const sk of ALL_SKILLS) {
      if (!skillLevels(sk.id).includes(1)) continue;
      for (let i = 0; i < 300; i++) expect(['choice', 'compare', 'order']).toContain(sk.gen(rng, 1).kind);
    }
  });

  it('解説には かならず 絵が ある', () => {
    for (const w of COURSE_WORLDS) for (const lv of LEVELS) for (let s = 0; s < 200; s++) {
      for (const q of buildCourse(w, lv, s)) expect(q.explain.visual).toBeTruthy();
    }
  });

  it('Lv1 は 問題にも 絵が ある（ヒントの絵・clock.match は せんたくしが 絵）', () => {
    for (const w of COURSE_WORLDS) for (let s = 0; s < 200; s++) {
      for (const q of buildCourse(w, 1, s)) {
        const pics = q.kind === 'choice' && q.choices.every((c) => c.visual);
        expect(q.visual || q.hint || pics, q.skill).toBeTruthy();
      }
    }
  });

  it('ヒントの絵は 絵で おぼえる 技能だけ・ほかの絵と かさならない', () => {
    for (const w of COURSE_WORLDS) for (const lv of LEVELS) for (let s = 0; s < 100; s++) {
      for (const q of buildCourse(w, lv, s)) {
        if (q.hint) {
          expect(isPicSkill(q.skill), q.skill).toBe(true);
          expect(q.visual, q.skill).toBeUndefined();
        }
      }
    }
    for (const sk of PIC_SKILLS) {
      const def = ALL_SKILLS.find((d) => d.id === sk)!;
      expect(def, sk).toBeTruthy();
    }
  });

  it('比較には「おなじ」も出る・左右どちらも出る', () => {
    const seen = new Set<string>();
    for (let s = 0; s < 300; s++) for (const q of buildCourse('water', 3, s)) if (q.kind === 'compare') seen.add(q.answer);
    expect(seen).toEqual(new Set(['left', 'right', 'same']));
  });

  it('同じ seed なら同じ問題（数値と順番だけかわる固定構成）', () => {
    const a = buildCourse('clock', 2, 5).map((q) => q.key);
    expect(buildCourse('clock', 2, 5).map((q) => q.key)).toEqual(a);
    const b = buildCourse('clock', 2, 6).map((q) => q.skill);
    expect(buildCourse('clock', 2, 5).map((q) => q.skill)).toEqual(b);
  });

  it('きょうのぼうけん：候補が少なくても 10問', () => {
    for (let s = 0; s < 300; s++) {
      const rng = makeRng(s);
      const cands: DailyCandidate[] = rng.shuffle(ALL_SKILLS).slice(0, rng.int(1, 20)).map((sk) => ({
        skill: sk.id, level: skillLevels(sk.id)[0], kind: rng.pick(['fresh', 'review', 'strong'] as const), priority: rng.int(0, 5),
      }));
      const qs = buildDaily(cands, s);
      expect(qs.length).toBe(10);
      expect(new Set(qs.map((q) => q.key)).size).toBe(10);
      qs.forEach(checkQ);
    }
  });
});
