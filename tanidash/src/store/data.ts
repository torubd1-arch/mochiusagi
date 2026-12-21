// 保存データの形・初期値・検証。端末の中（localStorage）だけに保存する。個人情報は持たない。
import type { SessionState } from '../game/session';
import type { PicStage, PicStat } from '../core/pics';
import { DEFAULT_LOOK, toLook, type Look } from './cosmetics';

export const SCHEMA_VERSION = 1;
export const APP_ID = 'tani-dash';

export interface SessionRecord {
  id: string;
  /** 遊んだ日（端末の日付 YYYY-MM-DD） */
  date: string;
  /** 終了時刻（エポックミリ秒。並べかえ用） */
  ts: number;
  mode: 'daily' | 'attack';
  courseId: string;
  courseVersion: number;
  /** 記録タイム（こたえた時間＋ペナルティ。ミリ秒） */
  timeMs: number;
  answerMs: number;
  penalties: number;
  firstCorrect: number;
  total: number;
  noMiss: boolean;
  /** 公式記録か（中断から再開したものは false） */
  official: boolean;
  /** 問題ごとの結果 */
  items: { skill: string; first: boolean; ms: number }[];
}

export interface SkillStat {
  /** 復習の段階（0 = 翌日、1 = 3日後、2 = 7日後、3 = 14日後） */
  box: number;
  /** つぎの復習日 */
  due: string;
  /** 最後に段階を更新した日（1日1回まで） */
  lastDay: string;
  seen: number;
  correct: number;
}

export interface CourseStat {
  clears: number;
  /** ベストタイム（初回正解 9問以上）。courseVersion ごと */
  best: Record<string, number>;
  /** 全問初回正解のベスト */
  bestPerfect: Record<string, number>;
  /** 解放条件を満たした日 */
  qualifyDays: string[];
  lastTimeMs: number | null;
}

export interface Settings {
  bgm: number; // 0〜1
  se: number; // 0〜1
  mute: boolean;
  reduced: boolean;
  showTimer: boolean;
  /** 保護者がレベルを自由に選べるようにする */
  freeLevel: boolean;
  /** 漢字に ふりがなを つける */
  furigana: boolean;
  /** まちがえた ときの 解説を 声で 読む（ずんだもん） */
  voice: boolean;
}

export interface SaveData {
  app: typeof APP_ID;
  schema: number;
  sessions: SessionRecord[];
  skills: Record<string, SkillStat>;
  courses: Record<string, CourseStat>;
  playDays: string[];
  /** 今までに もらった クリスタルの合計（使って減ることはない） */
  crystals: number;
  /** 受けとった固定報酬の id */
  rewards: string[];
  /** ロボットの きせかえ（古い データの { color, acc } も よめる） */
  robot: Look;
  settings: Settings;
  /** 絵で おぼえる だんかい（技能ごと） */
  pics: Record<string, PicStat>;
  /** 途中のプレイ（再読みこみ後に再開できる。公式記録にはしない） */
  inProgress: { state: SessionState; savedAt: number } | null;
  /** まなぶ：おわった レッスンの id */
  lessons: string[];
}

export const DEFAULT_SETTINGS: Settings = { bgm: 0.5, se: 0.8, mute: false, reduced: false, showTimer: true, freeLevel: false, furigana: true, voice: true };

export function emptyData(): SaveData {
  return {
    app: APP_ID, schema: SCHEMA_VERSION, sessions: [], skills: {}, courses: {}, playDays: [], crystals: 0, rewards: [],
    robot: { ...DEFAULT_LOOK }, settings: { ...DEFAULT_SETTINGS }, pics: {}, inProgress: null, lessons: [],
  };
}

export function emptyCourse(): CourseStat {
  return { clears: 0, best: {}, bestPerfect: {}, qualifyDays: [], lastTimeMs: null };
}

// ---- 検証（バックアップの読みこみ・保存データの読み出しで使う） ----

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const isNum = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);
const isStr = (x: unknown): x is string => typeof x === 'string';
const isDate = (x: unknown): x is string => isStr(x) && /^\d{4}-\d{2}-\d{2}$/.test(x);
const isBool = (x: unknown): x is boolean => typeof x === 'boolean';

function fail(msg: string): never {
  throw new Error(msg);
}

function vSession(x: unknown, i: number): SessionRecord {
  const at = `きろく ${i + 1}`;
  if (!isObj(x)) fail(`${at} の形が ちがいます`);
  if (!isStr(x.id) || !isDate(x.date) || !isNum(x.ts)) fail(`${at}：id・日付が ただしく ありません`);
  if (x.mode !== 'daily' && x.mode !== 'attack') fail(`${at}：mode が ただしく ありません`);
  if (!isStr(x.courseId) || !isNum(x.courseVersion)) fail(`${at}：コースが ただしく ありません`);
  for (const k of ['timeMs', 'answerMs', 'penalties', 'firstCorrect', 'total'] as const) if (!isNum(x[k]) || (x[k] as number) < 0) fail(`${at}：${k} が ただしく ありません`);
  if (!isBool(x.noMiss) || !isBool(x.official)) fail(`${at}：noMiss・official が ただしく ありません`);
  if (!Array.isArray(x.items)) fail(`${at}：items が ありません`);
  const items = x.items.map((it) => {
    if (!isObj(it) || !isStr(it.skill) || !isBool(it.first) || !isNum(it.ms)) fail(`${at}：items が ただしく ありません`);
    return { skill: it.skill, first: it.first, ms: it.ms };
  });
  return {
    id: x.id, date: x.date, ts: x.ts, mode: x.mode, courseId: x.courseId, courseVersion: x.courseVersion,
    timeMs: x.timeMs as number, answerMs: x.answerMs as number, penalties: x.penalties as number,
    firstCorrect: x.firstCorrect as number, total: x.total as number, noMiss: x.noMiss, official: x.official, items,
  };
}

function vNumMap(x: unknown, at: string): Record<string, number> {
  if (!isObj(x)) fail(`${at} の形が ちがいます`);
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(x)) {
    if (!isNum(v) || v < 0) fail(`${at} の あたいが ちがいます`);
    out[k] = v;
  }
  return out;
}

/** 形をたしかめて、余計なものを落とした SaveData を返す。だめなら日本語のエラー */
export function validate(raw: unknown): SaveData {
  if (!isObj(raw)) fail('データの形が ちがいます');
  if (raw.app !== APP_ID) fail('たんいダッシュ！の データでは ありません');
  if (!isNum(raw.schema)) fail('データの版が ありません');
  if (raw.schema > SCHEMA_VERSION) fail('あたらしい版の データです。アプリを 更新してから 読みこんでください');
  const d = emptyData();
  if (!Array.isArray(raw.sessions)) fail('きろくが ありません');
  d.sessions = raw.sessions.map(vSession);
  if (!isObj(raw.skills)) fail('技能の データが ありません');
  for (const [k, v] of Object.entries(raw.skills)) {
    if (!isObj(v) || !isNum(v.box) || !isDate(v.due) || !isStr(v.lastDay) || !isNum(v.seen) || !isNum(v.correct)) fail(`技能 ${k} の データが ちがいます`);
    d.skills[k] = { box: Math.max(0, Math.min(3, Math.floor(v.box))), due: v.due, lastDay: v.lastDay, seen: v.seen, correct: v.correct };
  }
  if (!isObj(raw.courses)) fail('コースの データが ありません');
  for (const [k, v] of Object.entries(raw.courses)) {
    if (!isObj(v) || !isNum(v.clears) || !Array.isArray(v.qualifyDays) || !v.qualifyDays.every(isDate)) fail(`コース ${k} の データが ちがいます`);
    d.courses[k] = {
      clears: v.clears, best: vNumMap(v.best, `コース ${k} の ベスト`), bestPerfect: vNumMap(v.bestPerfect, `コース ${k} の ベスト`),
      qualifyDays: [...new Set(v.qualifyDays as string[])], lastTimeMs: isNum(v.lastTimeMs) ? v.lastTimeMs : null,
    };
  }
  if (!Array.isArray(raw.playDays) || !raw.playDays.every(isDate)) fail('あそんだ日の データが ちがいます');
  d.playDays = [...new Set(raw.playDays as string[])].sort();
  if (!isNum(raw.crystals) || raw.crystals < 0) fail('クリスタルの かずが ちがいます');
  d.crystals = Math.floor(raw.crystals);
  if (!Array.isArray(raw.rewards) || !raw.rewards.every(isStr)) fail('ごほうびの データが ちがいます');
  d.rewards = [...new Set(raw.rewards as string[])];
  if (isObj(raw.robot)) d.robot = toLook(raw.robot);
  if (isObj(raw.settings)) {
    const s = raw.settings;
    d.settings = {
      bgm: isNum(s.bgm) ? Math.max(0, Math.min(1, s.bgm)) : DEFAULT_SETTINGS.bgm,
      se: isNum(s.se) ? Math.max(0, Math.min(1, s.se)) : DEFAULT_SETTINGS.se,
      mute: isBool(s.mute) ? s.mute : DEFAULT_SETTINGS.mute,
      reduced: isBool(s.reduced) ? s.reduced : DEFAULT_SETTINGS.reduced,
      showTimer: isBool(s.showTimer) ? s.showTimer : DEFAULT_SETTINGS.showTimer,
      freeLevel: isBool(s.freeLevel) ? s.freeLevel : DEFAULT_SETTINGS.freeLevel,
      furigana: isBool(s.furigana) ? s.furigana : DEFAULT_SETTINGS.furigana,
      voice: isBool(s.voice) ? s.voice : DEFAULT_SETTINGS.voice,
    };
  }
  // 絵の だんかい（古い データには ない）
  if (raw.pics !== undefined) {
    if (!isObj(raw.pics)) fail('絵の だんかいの データが ちがいます');
    const st = (x: unknown): PicStage => (isNum(x) ? (Math.max(0, Math.min(2, Math.floor(x))) as PicStage) : 0);
    for (const [k, v] of Object.entries(raw.pics)) {
      if (!isObj(v) || !isNum(v.stage) || !isNum(v.streak)) fail(`絵の だんかい ${k} の データが ちがいます`);
      const stage = st(v.stage);
      d.pics[k] = { stage, streak: Math.max(0, Math.floor(v.streak)), best: Math.max(stage, st(v.best)) as PicStage };
    }
  }
  // まなぶ（古い データには ない）
  if (raw.lessons !== undefined) {
    if (!Array.isArray(raw.lessons) || !raw.lessons.every(isStr)) fail('まなぶの データが ちがいます');
    d.lessons = [...new Set(raw.lessons as string[])];
  }
  // 途中のプレイは バックアップの対象外（読みこみ時は すてる）
  d.inProgress = isObj(raw.inProgress) && isObj(raw.inProgress.state) && isNum(raw.inProgress.savedAt)
    ? (raw.inProgress as SaveData['inProgress']) : null;
  return d;
}
