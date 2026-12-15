import type { Tier } from '../config';
import type { Level, World } from '../core/question';
import type { Rng } from '../core/rng';
import type { Draft } from './util';

/** 技能（問題のテンプレート）。id がそのまま技能ID */
export interface SkillDef {
  id: string;
  world: World;
  /** 保護者画面に出す名前 */
  name: string;
  /** 1つの技能が持つ問題の種類数のめやす（同じコースで何回まで使えるか） */
  gen: (rng: Rng, level: Level) => Draft;
}

/** コースの1問ぶんの枠 */
export interface Slot {
  skill: string;
  tier: Tier;
}

/** ワールドごとの、レベル別の固定のコース構成（10問。数値と選択肢の順だけが毎回かわる） */
export type Plan = Record<Level, Slot[]>;

export const slot = (tier: Tier, ...skills: string[]): Slot[] => skills.map((skill) => ({ skill, tier }));
