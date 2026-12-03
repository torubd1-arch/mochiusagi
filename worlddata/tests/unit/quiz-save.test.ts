import { describe, expect, it } from 'vitest';
import { answerQuiz, correctAnswer, generateQuestion, isDistinguishable, nextQuestion, startQuiz, type QuizDifficulty } from '../../src/game/quiz/quiz';
import { Rng } from '../../src/game/rng';
import { defaultSave, exportSave, importSave, migrate, recordBattle, recordQuiz, registerSeen } from '../../src/storage/save';
import { applyAction, createBattle, remainingCards, scores, battleWinner } from '../../src/game/battle/engine';
import { realData } from './helpers';

const data = realData();

describe('二択クイズ', () => {
  it('同値・表示上区別できない問題は出題しない', () => {
    for (const d of ['intro', 'standard', 'master'] as QuizDifficulty[]) {
      const rng = new Rng(1);
      const asked = new Set<string>();
      for (let i = 0; i < 200; i++) {
        const q = generateQuestion(data, d, rng, asked)!;
        expect(q).not.toBeNull();
        expect(isDistinguishable(data, data.stat(q.statId), q.a, q.b)).toBe(true);
        expect(asked.has(q.key)).toBe(false);
        asked.add(q.key);
      }
    }
  });
  it('入門は基本的な統計（難易度1中心）、達人はマニアック中心', () => {
    const count = (d: QuizDifficulty) => {
      const rng = new Rng(3);
      const tally = { 1: 0, 2: 0, 3: 0 } as Record<number, number>;
      for (let i = 0; i < 300; i++) tally[data.stat(generateQuestion(data, d, rng, new Set())!.statId).d]++;
      return tally;
    };
    const intro = count('intro');
    const master = count('master');
    expect(intro[3]).toBe(0);
    expect(intro[1]).toBeGreaterThan(intro[2]);
    expect(master[3]).toBeGreaterThan(master[1]);
  });
  it('連続正解数を正しく数え、不正解で終了する', () => {
    let s = startQuiz(data, 'standard', 123);
    for (let i = 0; i < 5; i++) {
      s = answerQuiz(data, s, correctAnswer(data, s.current!));
      expect(s.status).toBe('answered');
      expect(s.streak).toBe(i + 1);
      s = nextQuestion(data, s);
    }
    const wrong = s.current!.a === correctAnswer(data, s.current!) ? s.current!.b : s.current!.a;
    s = answerQuiz(data, s, wrong);
    expect(s.status).toBe('over');
    expect(s.streak).toBe(5);
    // 同一プレイ中に同じ問題を繰り返していない
    expect(new Set(s.asked).size).toBe(s.asked.length);
  });
  it('最高記録は更新時のみ上書きされる', () => {
    let d = recordQuiz(defaultSave(), 'intro', 7, 7);
    d = recordQuiz(d, 'intro', 3, 3);
    expect(d.quiz.best.intro).toBe(7);
    expect(d.quiz.plays).toBe(2);
  });
});

describe('保存データ', () => {
  it('エクスポートしたデータをインポートで復元できる', () => {
    let d = registerSeen(defaultSave(), ['JPN', 'BRA']);
    d = recordQuiz(d, 'master', 12, 12);
    const back = importSave(exportSave(d));
    expect(back).toEqual(d);
  });
  it('古い・欠けた保存データも既定値で補って読み込める', () => {
    const m = migrate({ version: 0, settings: { sound: false }, quiz: { best: { intro: 4 } } });
    expect(m.settings.sound).toBe(false);
    expect(m.settings.volume).toBe(0.6);
    expect(m.quiz.best.intro).toBe(4);
    expect(m.quiz.best.master).toBe(0);
    expect(m.version).toBe(1);
  });
  it('他のアプリのJSONや新しすぎる版は拒否する', () => {
    expect(() => importSave('{"app":"other"}')).toThrow();
    expect(() => migrate({ version: 99 })).toThrow();
  });
  it('対戦結果がCPU難易度別成績・コレクションに反映される', () => {
    let s = createBattle(data, { seed: 5, mode: 'standard', kind: 'cpu', cpuLevel: 'hard', players: [{ name: 'P', isCpu: false }, { name: 'CPU', isCpu: true }] });
    s = applyAction(s, { type: 'start' });
    s = applyAction(s, { type: 'confirmSelection', player: 0, cards: s.hands[0].slice(0, 7) });
    s = applyAction(s, { type: 'confirmSelection', player: 1, cards: s.hands[1].slice(0, 7) });
    while (s.phase !== 'finished') {
      if (s.phase === 'reveal') { s = applyAction(s, { type: 'nextRound' }); continue; }
      s = applyAction(s, { type: 'playCard', player: s.activePlayer, card: remainingCards(s, s.activePlayer)[0] });
    }
    const d = recordBattle(defaultSave(), s, scores(s).wins, battleWinner(s));
    const c = d.battle.cpu.hard;
    expect(c.w + c.l + c.d).toBe(1);
    expect(d.battle.history).toHaveLength(1);
    for (const iso of s.selected[0]!) expect(d.collection[iso].used).toBe(1);
    // CPUが使ったカードは「出会った国」として登録されるが使用回数は増えない
    for (const iso of s.selected[1]!) expect(d.collection[iso].used).toBe(0);
  });
});
