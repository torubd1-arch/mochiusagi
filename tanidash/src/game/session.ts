// 1回のプレイの進行（画面から独立した純粋な状態遷移）。時刻は呼び出し側が単調な時計（performance.now）で渡す。
// タイマーは「こたえている間」だけ進む。正解演出・解説・切りかえ・一時停止の間は止まる。
import { CONFIG } from '../config';
import { isCorrect, type Question, type Response } from '../core/question';

export type Mode = 'daily' | 'attack' | 'check';
export type Phase = 'countdown' | 'answer' | 'correct' | 'explain' | 'finished';

export interface QRecord {
  skill: string;
  key: string;
  /** 1回目で正解したか（未回答は null） */
  firstCorrect: boolean | null;
  wrong: number;
  /** この問題に こたえていた時間（ミリ秒） */
  ms: number;
  /** 絵なしの だんかいで「ヒント」の 絵を みた */
  hint?: boolean;
}

export interface SessionState {
  mode: Mode;
  /** タイムアタックのコース（例 water-1）。きょうのぼうけんは 'daily' */
  courseId: string;
  questions: Question[];
  index: number;
  phase: Phase;
  /** こたえていた時間の合計（ペナルティなし） */
  answerMs: number;
  /** いまの こたえ区間の開始時刻（止まっている間は null） */
  runningSince: number | null;
  paused: boolean;
  penalties: number;
  combo: number;
  maxCombo: number;
  /** 達成したコンボの節目（3・5・10）。演出用 */
  comboEvent: number | null;
  records: QRecord[];
  /** 再読みこみなどで中断から再開した（公式記録にしない） */
  resumed: boolean;
  /** 直前の誤答（解説で使う） */
  lastWrong: Response | null;
}

export const COMBO_STEPS = [3, 5, 10];

export function newSession(mode: Mode, courseId: string, questions: Question[]): SessionState {
  return {
    mode, courseId, questions, index: 0, phase: 'countdown', answerMs: 0, runningSince: null, paused: false,
    penalties: 0, combo: 0, maxCombo: 0, comboEvent: null,
    records: questions.map((q) => ({ skill: q.skill, key: q.key, firstCorrect: null, wrong: 0, ms: 0 })),
    resumed: false, lastWrong: null,
  };
}

/** 止めて、走っていた分を足す */
function stop(s: SessionState, now: number): SessionState {
  if (s.runningSince == null) return s;
  const d = Math.max(0, now - s.runningSince);
  const records = s.records.map((r, i) => (i === s.index ? { ...r, ms: r.ms + d } : r));
  return { ...s, answerMs: s.answerMs + d, runningSince: null, records };
}

export type Action =
  | { type: 'go'; now: number } // カウントダウンが終わった
  | { type: 'answer'; response: Response; now: number }
  | { type: 'confirm'; now: number } // 解説を見て、こたえを たしかめた
  | { type: 'next'; now: number } // 正解演出が終わった
  | { type: 'pause'; now: number }
  | { type: 'hint' } // ヒントの 絵を みた
  | { type: 'resume'; now: number };

export function reduce(s: SessionState, a: Action): SessionState {
  switch (a.type) {
    case 'go':
      if (s.phase !== 'countdown') return s;
      return { ...s, phase: 'answer', runningSince: s.paused ? null : a.now };
    case 'answer': {
      // 連打・二重タップ・一時停止中は うけつけない
      if (s.phase !== 'answer' || s.paused || s.runningSince == null) return s;
      const st = stop(s, a.now);
      const q = s.questions[s.index];
      const rec = st.records[s.index];
      if (isCorrect(q, a.response)) {
        const first = rec.firstCorrect ?? true;
        const combo = first ? st.combo + 1 : 0;
        return {
          ...st, phase: 'correct', combo, maxCombo: Math.max(st.maxCombo, combo),
          comboEvent: COMBO_STEPS.includes(combo) ? combo : null,
          records: st.records.map((r, i) => (i === s.index ? { ...r, firstCorrect: first } : r)),
          lastWrong: null,
        };
      }
      return {
        ...st, phase: 'explain', combo: 0, comboEvent: null, penalties: st.penalties + 1, lastWrong: a.response,
        records: st.records.map((r, i) => (i === s.index ? { ...r, firstCorrect: false, wrong: r.wrong + 1 } : r)),
      };
    }
    case 'confirm':
      if (s.phase !== 'explain') return s;
      return advance(s, a.now);
    case 'next':
      if (s.phase !== 'correct') return s;
      return advance(s, a.now);
    case 'hint':
      if (s.phase !== 'answer') return s;
      return { ...s, records: s.records.map((r, i) => (i === s.index ? { ...r, hint: true } : r)) };
    case 'pause':
      if (s.paused || s.phase === 'finished') return s;
      return { ...stop(s, a.now), paused: true };
    case 'resume':
      if (!s.paused) return s;
      return { ...s, paused: false, runningSince: s.phase === 'answer' ? a.now : null };
  }
}

function advance(s: SessionState, now: number): SessionState {
  const index = s.index + 1;
  if (index >= s.questions.length) return { ...s, index: s.questions.length - 1, phase: 'finished', runningSince: null, comboEvent: null };
  return { ...s, index, phase: 'answer', runningSince: s.paused ? null : now, comboEvent: null, lastWrong: null };
}

/** いまの表示用の時間（ペナルティ込み・ミリ秒） */
export function liveMs(s: SessionState, now: number): number {
  const run = s.runningSince == null ? 0 : Math.max(0, now - s.runningSince);
  return s.answerMs + run + s.penalties * CONFIG.PENALTY_SEC * 1000;
}

export const totalMs = (s: SessionState) => s.answerMs + s.penalties * CONFIG.PENALTY_SEC * 1000;
export const firstCorrectCount = (s: SessionState) => s.records.filter((r) => r.firstCorrect === true).length;
export const isNoMiss = (s: SessionState) => s.phase === 'finished' && s.penalties === 0;

/** 秒を小数1けたで（切り捨て。表示と記録で同じ値） */
export function fmtSec(ms: number): string {
  return (Math.floor(ms / 100) / 10).toFixed(1);
}

/** 中断から再開するとき：止まった状態に戻し、公式記録から外す */
export function restore(s: SessionState): SessionState {
  return { ...s, runningSince: null, paused: true, resumed: true };
}
