// 記録・復習・解放・ごほうび（画面から独立。tests/unit でテスト）
import { CONFIG, COURSE_VERSION } from '../config';
import type { CourseWorld, Level } from '../core/question';
import { courseId, LEVELS, parseCourseId, skillLevels, SKILL, WORLD_PLAN, WORLDS, type DailyCandidate } from '../gen';
import { firstCorrectCount, isNoMiss, totalMs, type SessionState } from '../game/session';
import { nextPic } from '../core/pics';
import { emptyCourse, type SaveData, type SessionRecord, type SkillStat } from './data';

// ---- 日付（端末の日付） ----

export function localDate(d: Date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function addDays(date: string, n: number): string {
  const [y, m, d] = date.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return t.toISOString().slice(0, 10);
}

export function daysBetween(a: string, b: string): number {
  const ms = (s: string) => {
    const [y, m, d] = s.split('-').map(Number);
    return Date.UTC(y, m - 1, d);
  };
  return Math.round((ms(b) - ms(a)) / 86400000);
}

// ---- 解放 ----

export function courseStat(data: SaveData, id: string) {
  return data.courses[id] ?? emptyCourse();
}

/** 次のレベルの解放条件を満たした日数 */
export const qualifyCount = (data: SaveData, id: string) => courseStat(data, id).qualifyDays.length;

export function isUnlocked(data: SaveData, world: CourseWorld, level: Level): boolean {
  if (data.settings.freeLevel) return true;
  if (world === 'mix' && level === 1) return WORLDS.every((w) => courseStat(data, courseId(w, 1)).clears > 0);
  if (level === 1) return true;
  if (!isUnlocked(data, world, (level - 1) as Level)) return false;
  return qualifyCount(data, courseId(world, (level - 1) as Level)) >= CONFIG.UNLOCK_DAYS;
}

export function unlockedList(data: SaveData): string[] {
  const out: string[] = [];
  for (const w of ['water', 'clock', 'length', 'mix'] as CourseWorld[]) for (const lv of LEVELS) if (isUnlocked(data, w, lv)) out.push(courseId(w, lv));
  return out;
}

// ---- ロボットの きせかえ（もらった クリスタルの合計で ふえる。ガチャなし・へらない） ----

export const ROBOT_COLORS = [
  { id: 'blue', name: 'あお', need: 0, body: '#3b82f6', dark: '#1d4ed8' },
  { id: 'red', name: 'あか', need: 3, body: '#ef4444', dark: '#b91c1c' },
  { id: 'green', name: 'みどり', need: 8, body: '#22c55e', dark: '#15803d' },
  { id: 'yellow', name: 'きいろ', need: 15, body: '#facc15', dark: '#a16207' },
  { id: 'purple', name: 'むらさき', need: 25, body: '#a855f7', dark: '#7e22ce' },
  { id: 'silver', name: 'ぎんいろ', need: 40, body: '#cbd5e1', dark: '#64748b' },
  { id: 'gold', name: 'きんいろ', need: 60, body: '#fbbf24', dark: '#b45309' },
];

export const ROBOT_ACCS = [
  { id: 'none', name: 'なし', need: 0 },
  { id: 'antenna', name: 'ほしの アンテナ', need: 5 },
  { id: 'cap', name: 'ぼうし', need: 12 },
  { id: 'scarf', name: 'マフラー', need: 20 },
  { id: 'jet', name: 'ジェット', need: 35 },
  { id: 'crown', name: 'おうかん', need: 50 },
  { id: 'cape', name: 'マント', need: 80 },
];

// ---- 終了処理 ----

export interface RewardGot {
  id: string;
  label: string;
  crystals: number;
}

export interface FinishResult {
  record: SessionRecord;
  official: boolean;
  timeMs: number;
  firstCorrect: number;
  noMiss: boolean;
  /** 前回（同じコース・同じ版の公式記録）とのタイム差。初回は null */
  diffMs: number | null;
  /** ベストの対象か（初回正解 9問以上） */
  bestEligible: boolean;
  newBest: boolean;
  newBestPerfect: boolean;
  rewards: RewardGot[];
  crystals: number;
  /** この回で新しく ひらいたコース */
  unlocked: string[];
  /** 新しく つかえるように なった きせかえ */
  newCosmetics: string[];
}

function updateSkill(prev: SkillStat | undefined, allFirst: boolean, n: number, nFirst: number, today: string): SkillStat {
  const base: SkillStat = prev ?? { box: 0, due: today, lastDay: '', seen: 0, correct: 0 };
  const s = { ...base, seen: base.seen + n, correct: base.correct + nFirst };
  if (base.lastDay === today) return s; // 1日1回まで
  const iv = CONFIG.REVIEW_INTERVALS;
  if (!allFirst) return { ...s, box: 0, due: addDays(today, iv[0]), lastDay: today };
  const box = prev ? Math.min(base.box + 1, iv.length - 1) : 1;
  return { ...s, box, due: addDays(today, iv[box]), lastDay: today };
}

/** 絵で おぼえる だんかいを すすめる・もどす（れんしゅうの たしかめでも つかう）。data は 書きかえない */
export function applyPics(data: SaveData, s: SessionState): SaveData {
  const pics = { ...data.pics };
  s.records.forEach((r, i) => {
    if (!s.questions[i]?.hint || r.firstCorrect == null) return;
    pics[r.skill] = nextPic(pics[r.skill], r.firstCorrect, r.hint === true);
  });
  return { ...data, pics };
}

/** 1回のプレイの終わり。新しい SaveData と結果を返す（data は書きかえない） */
export function finishSession(data0: SaveData, s: SessionState, today: string, nowTs: number): { data: SaveData; result: FinishResult } {
  if (s.phase !== 'finished') throw new Error('まだ おわって いません');
  const data: SaveData = structuredClone(applyPics(data0, s));
  const official = !s.resumed;
  const timeMs = Math.floor(totalMs(s));
  const fc = firstCorrectCount(s);
  const noMiss = isNoMiss(s);
  const mode = s.mode === 'daily' ? 'daily' : 'attack';
  const record: SessionRecord = {
    id: `${nowTs.toString(36)}-${Math.floor(Math.random() * 1e6).toString(36)}`, date: today, ts: nowTs, mode, courseId: s.courseId,
    courseVersion: COURSE_VERSION, timeMs, answerMs: Math.floor(s.answerMs), penalties: s.penalties, firstCorrect: fc,
    total: s.questions.length, noMiss, official, items: s.records.map((r) => ({ skill: r.skill, first: r.firstCorrect === true, ms: Math.floor(r.ms) })),
  };
  const before = unlockedList(data);
  const cosBefore = cosmeticsOwned(data.crystals);
  const prevSame = [...data.sessions].reverse().find((r) => r.official && r.courseId === s.courseId && r.courseVersion === COURSE_VERSION);
  data.sessions.push(record);
  const result: FinishResult = {
    record, official, timeMs, firstCorrect: fc, noMiss, diffMs: official && prevSame ? timeMs - prevSame.timeMs : null,
    bestEligible: fc >= CONFIG.BEST_MIN_FIRST_CORRECT, newBest: false, newBestPerfect: false, rewards: [], crystals: 0, unlocked: [], newCosmetics: [],
  };

  // 復習（技能ごと）。中断からの再開でも 学習の記録としては つける
  const bySkill = new Map<string, { n: number; first: number }>();
  for (const it of record.items) {
    const g = bySkill.get(it.skill) ?? { n: 0, first: 0 };
    g.n++;
    if (it.first) g.first++;
    bySkill.set(it.skill, g);
  }
  for (const [sk, g] of bySkill) data.skills[sk] = updateSkill(data.skills[sk], g.first === g.n, g.n, g.first, today);

  if (!data.playDays.includes(today)) data.playDays = [...data.playDays, today].sort();

  if (official) {
    const give = (id: string | null, label: string, crystals: number) => {
      if (id) {
        if (data.rewards.includes(id)) return;
        data.rewards.push(id);
      }
      result.rewards.push({ id: id ?? label, label, crystals });
      result.crystals += crystals;
    };
    // ボスを たおした
    give(null, 'ボスを たおした', 1);
    if (s.records[s.records.length - 1]?.firstCorrect) give(null, 'ボスに 1かいで せいかい', 1);
    if (noMiss) give(null, 'ノーミス', 2);

    if (mode === 'attack' && parseCourseId(s.courseId)) {
      const c = data.courses[s.courseId] ?? emptyCourse();
      if (c.clears === 0) give(`first:${s.courseId}`, 'はじめての クリア', 3);
      c.clears++;
      c.lastTimeMs = timeMs;
      const v = String(COURSE_VERSION);
      if (result.bestEligible && (c.best[v] == null || timeMs < c.best[v])) {
        if (c.best[v] != null) give(null, 'ベストタイム こうしん', 2);
        result.newBest = true;
        c.best[v] = timeMs;
      }
      if (fc === s.questions.length && (c.bestPerfect[v] == null || timeMs < c.bestPerfect[v])) {
        result.newBestPerfect = true;
        c.bestPerfect[v] = timeMs;
      }
      if (fc >= CONFIG.UNLOCK_FIRST_CORRECT && !c.qualifyDays.includes(today)) c.qualifyDays = [...c.qualifyDays, today];
      data.courses[s.courseId] = c;
    }
    if (mode === 'daily') give(`daily:${today}`, 'きょうの ぼうけん たっせい', 1);
    for (const n of CONFIG.PLAY_DAY_REWARDS) if (data.playDays.length >= n) give(`days:${n}`, `${n}日 あそんだ`, 5);
    data.crystals += result.crystals;
  }
  result.unlocked = unlockedList(data).filter((id) => !before.includes(id));
  result.newCosmetics = cosmeticsOwned(data.crystals).filter((id) => !cosBefore.includes(id));
  data.inProgress = null;
  return { data, result };
}

export function cosmeticsOwned(crystals: number): string[] {
  return [...ROBOT_COLORS.filter((c) => crystals >= c.need).map((c) => `color:${c.id}`), ...ROBOT_ACCS.filter((a) => crystals >= a.need).map((a) => `acc:${a.id}`)];
}

// ---- きょうのぼうけん ----

/** いま 遊べる技能と、その レベル（ひらいている いちばん上のレベル） */
export function availableSkills(data: SaveData): { skill: string; level: Level }[] {
  const out = new Map<string, Level>();
  for (const w of WORLDS) for (const lv of LEVELS) {
    if (!isUnlocked(data, w, lv)) continue;
    for (const s of WORLD_PLAN[w][lv]) out.set(s.skill, lv);
  }
  return [...out].map(([skill, level]) => ({ skill, level }));
}

export function dailyCandidates(data: SaveData, today: string): DailyCandidate[] {
  return availableSkills(data).map(({ skill, level }) => {
    const st = data.skills[skill];
    if (!st) return { skill, level: skillLevels(skill).find((l) => l <= level) ?? level, kind: 'fresh', priority: level };
    if (st.due <= today) return { skill, level, kind: 'review', priority: st.box * 10 - daysBetween(st.due, today) };
    return { skill, level, kind: 'strong', priority: -st.box };
  });
}

export const playedDailyToday = (data: SaveData, today: string) => data.sessions.some((r) => r.mode === 'daily' && r.date === today && r.official);

// ---- 保護者むけの集計 ----

export interface ParentStats {
  sessions: SessionRecord[];
  days: number;
  firstRate: number | null;
  /** コースごとのタイムの うつりかわり（公式・同じ版） */
  courseTrends: { courseId: string; points: { date: string; sec: number; first: number }[] }[];
  /** 日ごとの 初回正解率 */
  accuracy: { date: string; rate: number }[];
  weak: { skill: string; name: string; rate: number; n: number }[];
  dueToday: { skill: string; name: string; due: string }[];
}

export function parentStats(data: SaveData, today: string, periodDays: number | null): ParentStats {
  const from = periodDays == null ? '0000-00-00' : addDays(today, -(periodDays - 1));
  const sessions = data.sessions.filter((r) => r.date >= from && r.date <= today);
  const items = sessions.flatMap((r) => r.items);
  const courseIds = [...new Set(sessions.filter((r) => r.mode === 'attack').map((r) => r.courseId))].sort();
  const courseTrends = courseIds.map((id) => ({
    courseId: id,
    points: sessions.filter((r) => r.courseId === id && r.official && r.courseVersion === COURSE_VERSION)
      .map((r) => ({ date: r.date, sec: r.timeMs / 1000, first: r.firstCorrect })),
  }));
  const byDay = new Map<string, { n: number; f: number }>();
  for (const r of sessions) {
    const g = byDay.get(r.date) ?? { n: 0, f: 0 };
    g.n += r.total;
    g.f += r.firstCorrect;
    byDay.set(r.date, g);
  }
  const accuracy = [...byDay].sort(([a], [b]) => (a < b ? -1 : 1)).map(([date, g]) => ({ date, rate: g.f / g.n }));
  const bySkill = new Map<string, { n: number; f: number }>();
  for (const it of items) {
    const g = bySkill.get(it.skill) ?? { n: 0, f: 0 };
    g.n++;
    if (it.first) g.f++;
    bySkill.set(it.skill, g);
  }
  const weak = [...bySkill].map(([skill, g]) => ({ skill, name: SKILL[skill]?.name ?? skill, rate: g.f / g.n, n: g.n }))
    .filter((w) => w.rate < 0.8 && w.n >= 2).sort((a, b) => a.rate - b.rate || b.n - a.n).slice(0, 8);
  const dueToday = Object.entries(data.skills).filter(([, st]) => st.due <= today)
    .map(([skill, st]) => ({ skill, name: SKILL[skill]?.name ?? skill, due: st.due })).sort((a, b) => (a.due < b.due ? -1 : 1));
  return {
    sessions, days: new Set(sessions.map((r) => r.date)).size,
    firstRate: items.length ? items.filter((i) => i.first).length / items.length : null,
    courseTrends, accuracy, weak, dueToday,
  };
}
