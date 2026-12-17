// コースの組み立て（タイムアタック・ミックス・きょうのぼうけん・れんしゅうの確認）
import { CONFIG, slotTiers, TIER_ORDER, type Tier } from '../config';
import type { CourseWorld, Level, Question, World } from '../core/question';
import { makeRng, type Rng } from '../core/rng';
import { CLOCK_PLAN, CLOCK_SKILLS } from './clock';
import { LENGTH_PLAN, LENGTH_SKILLS } from './length';
import type { Plan, SkillDef, Slot } from './types';
import { isPicSkill } from '../core/pics';
import { WATER_PLAN, WATER_SKILLS } from './water';

export const ALL_SKILLS: SkillDef[] = [...WATER_SKILLS, ...CLOCK_SKILLS, ...LENGTH_SKILLS];
export const SKILL: Record<string, SkillDef> = Object.fromEntries(ALL_SKILLS.map((s) => [s.id, s]));

export const WORLD_PLAN: Record<World, Plan> = { water: WATER_PLAN, clock: CLOCK_PLAN, length: LENGTH_PLAN };
export const WORLDS: World[] = ['water', 'clock', 'length'];
export const COURSE_WORLDS: CourseWorld[] = ['water', 'clock', 'length', 'mix'];
export const LEVELS: Level[] = [1, 2, 3];

/** ミックスのボスの国（レベルごとに固定） */
const MIX_BOSS: Record<Level, World> = { 1: 'length', 2: 'water', 3: 'clock' };

/** ミックス王国：各国の 導入・基礎・応用 から1問ずつ（計9問）＋ボス */
function mixPlan(level: Level): Slot[] {
  const tiers = slotTiers();
  const pickTier = (w: World, t: Tier, n = 0) => WORLD_PLAN[w][level].filter((s) => s.tier === t)[n].skill;
  const skills = [
    pickTier('water', 'intro'), pickTier('clock', 'intro'), pickTier('length', 'intro'),
    pickTier('water', 'basic', 1), pickTier('clock', 'basic', 1), pickTier('length', 'basic', 1),
    pickTier('water', 'applied'), pickTier('clock', 'applied'), pickTier('length', 'applied'),
    pickTier(MIX_BOSS[level], 'boss'),
  ];
  return skills.map((skill, i) => ({ skill, tier: tiers[i] }));
}

export function coursePlan(world: CourseWorld, level: Level): Slot[] {
  return world === 'mix' ? mixPlan(level) : WORLD_PLAN[world][level];
}

export const courseId = (world: CourseWorld, level: Level) => `${world}-${level}`;
export function parseCourseId(id: string): { world: CourseWorld; level: Level } | null {
  const m = /^(water|clock|length|mix)-([123])$/.exec(id);
  return m ? { world: m[1] as CourseWorld, level: Number(m[2]) as Level } : null;
}

/** スキルが使われている最初のレベル */
export function skillLevels(skill: string): Level[] {
  const w = SKILL[skill].world;
  return LEVELS.filter((lv) => WORLD_PLAN[w][lv].some((s) => s.skill === skill));
}

/** 1問つくる。同じ key は使わない（数回やり直す） */
export function makeQuestion(rng: Rng, slot: Slot, level: Level, used: Set<string>, idx: number): Question {
  const def = SKILL[slot.skill];
  if (!def) throw new Error(`unknown skill ${slot.skill}`);
  let last: Error | null = null;
  for (let t = 0; t < 60; t++) {
    try {
      const d = def.gen(rng, level);
      const key = `${slot.skill}|${d.key}`;
      if (used.has(key)) continue;
      used.add(key);
      const { hint, ...rest } = d;
      // 絵で おぼえる 技能だけ ヒントの絵を のこす（だす かどうかは だんかいで きめる）
      const keep = isPicSkill(slot.skill) && !rest.visual && hint ? { hint } : {};
      return { ...rest, ...keep, key, id: `${idx}-${key}`, skill: slot.skill, world: def.world, level, tier: slot.tier } as Question;
    } catch (e) {
      last = e as Error;
    }
  }
  throw last ?? new Error(`問題が作れません：${slot.skill}`);
}

export function buildCourse(world: CourseWorld, level: Level, seed: number): Question[] {
  const rng = makeRng(seed);
  const used = new Set<string>();
  return coursePlan(world, level).map((s, i) => makeQuestion(rng, s, level, used, i));
}

/** きょうのぼうけん用の候補 */
export interface DailyCandidate {
  skill: string;
  level: Level;
  kind: 'fresh' | 'review' | 'strong';
  /** 優先度（小さいほど先） */
  priority: number;
}

/** 新規:復習:得意 = 3:4:3 を目安に 10問。足りない分は ほかの種類から補う。やさしい順にならべ、最後はボス */
export function buildDaily(cands: DailyCandidate[], seed: number): Question[] {
  const rng = makeRng(seed);
  const total = CONFIG.QUESTIONS;
  const want = CONFIG.DAILY_MIX;
  const byKind = (k: DailyCandidate['kind']) => rng.shuffle(cands.filter((c) => c.kind === k)).sort((a, b) => a.priority - b.priority);
  const pools = { fresh: byKind('fresh'), review: byKind('review'), strong: byKind('strong') };
  const chosen: DailyCandidate[] = [];
  const take = (k: keyof typeof pools, n: number) => {
    while (n > 0 && pools[k].length) {
      chosen.push(pools[k].shift()!);
      n--;
    }
  };
  take('review', want.review);
  take('fresh', want.fresh);
  take('strong', want.strong);
  // 補充（復習 → 新規 → 得意 の順）。それでも足りなければ同じ技能をくり返す
  for (const k of ['review', 'fresh', 'strong'] as const) take(k, total - chosen.length);
  let i = 0;
  const base = [...chosen];
  while (chosen.length < total && base.length) chosen.push(base[i++ % base.length]);
  if (!chosen.length) throw new Error('きょうのぼうけんの候補がありません');
  // 並べ方：やさしい（低いレベル・導入寄り）→ むずかしい。最後の1問をボス扱い
  const diff = (c: DailyCandidate) => {
    const slot = WORLD_PLAN[SKILL[c.skill].world][c.level].find((s) => s.skill === c.skill);
    return c.level * 10 + TIER_ORDER.indexOf(slot?.tier ?? 'basic');
  };
  chosen.sort((a, b) => diff(a) - diff(b));
  const tiers = slotTiers();
  const used = new Set<string>();
  return chosen.map((c, idx) => {
    // 同じ技能をくり返して 問題の種類が足りなくなったら、同じ国・同じレベルの ほかの技能で代える
    const w = SKILL[c.skill].world;
    const alts = [c.skill, ...rng.shuffle(WORLD_PLAN[w][c.level].map((s) => s.skill))];
    for (const sk of alts) {
      try {
        return makeQuestion(rng, { skill: sk, tier: tiers[idx] }, c.level, used, idx);
      } catch {
        /* つぎの候補へ */
      }
    }
    throw new Error(`きょうのぼうけん：問題が作れません（${c.skill}）`);
  });
}

/** れんしゅうの あとの 確認（タイマーなし・短め） */
export function buildCheck(skills: string[], level: Level, seed: number, n = 3): Question[] {
  const rng = makeRng(seed);
  const used = new Set<string>();
  return Array.from({ length: n }, (_, i) => makeQuestion(rng, { skill: skills[i % skills.length], tier: 'basic' }, level, used, i));
}
