// たんいずかん：絵で おぼえる きほんの ページ。skills を ぜんぶ 絵なしで できたら ハンコ
import type { Visual, World } from '../core/question';
import type { PicStage, PicStat } from '../core/pics';
import { q } from '../core/units';
import { hintVisual, relationVisual } from './util';

export interface ZukanEntry {
  id: string;
  world: World;
  title: string;
  skills: string[];
  visual: Visual;
}

export const ZUKAN: ZukanEntry[] = [
  { id: 'v-read', world: 'water', title: 'L・dL・mL の よみかた', skills: ['volume.unit.read'], visual: { type: 'unitCards', units: ['L', 'dL', 'mL'] } },
  { id: 'v-L-dL', world: 'water', title: '1 L ＝ 10 dL', skills: ['volume.base.L_dL'], visual: relationVisual('L', 'dL') },
  { id: 'v-dL-mL', world: 'water', title: '1 dL ＝ 100 mL', skills: ['volume.base.dL_mL'], visual: relationVisual('dL', 'mL') },
  { id: 'v-L-mL', world: 'water', title: '1 L ＝ 1000 mL', skills: ['volume.base.L_mL'], visual: relationVisual('L', 'mL') },
  { id: 'v-cup', world: 'water', title: 'コップ 10ぱいで 1 L', skills: ['volume.base.count'], visual: { type: 'pour', small: '1 dL', count: 10, big: '1 L' } },
  { id: 'v-order', world: 'water', title: 'おおい じゅん', skills: ['volume.compare.base', 'volume.order.base'], visual: hintVisual([q(1, 'L'), q(1, 'dL'), q(1, 'mL')]) },
  { id: 'l-read', world: 'length', title: 'm・cm・mm の よみかた', skills: ['length.unit.read'], visual: { type: 'unitCards', units: ['m', 'cm', 'mm'] } },
  { id: 'l-cm-mm', world: 'length', title: '1 cm ＝ 10 mm', skills: ['length.base.cm_mm'], visual: relationVisual('cm', 'mm') },
  { id: 'l-m-cm', world: 'length', title: '1 m ＝ 100 cm', skills: ['length.base.m_cm'], visual: relationVisual('m', 'cm') },
  { id: 'l-m-mm', world: 'length', title: '1 m ＝ 1000 mm', skills: ['length.base.m_mm'], visual: relationVisual('m', 'mm') },
  { id: 'l-order', world: 'length', title: 'ながい じゅん', skills: ['length.compare.base', 'length.order.base'], visual: hintVisual([q(1, 'm'), q(1, 'cm'), q(1, 'mm')]) },
  { id: 'c-order', world: 'clock', title: 'じこくの じゅん', skills: ['clock.order.time'], visual: { type: 'clocks', items: [{ time: { h: 7, m: 0 }, label: '7時' }, { time: { h: 7, m: 30 }, label: '7時30分' }, { time: { h: 8, m: 0 }, label: '8時' }] } },
  { id: 'c-h-m', world: 'clock', title: '1時間 ＝ 60分', skills: ['clock.dur.h_to_m'], visual: { type: 'units', left: [{ u: '時間', n: 1 }], right: [{ u: '分', n: 60 }], caption: 'ながい はりが 1しゅう ＝ 60分 ＝ 1時間' } },
  { id: 'c-day', world: 'clock', title: '1日 ＝ 24時間', skills: ['clock.dur.day'], visual: { type: 'dayline', time: { h: 12, m: 0 }, label: '正午' } },
];

export interface ZukanStatus {
  /** ぜんぶの 技能で 絵なしまで いった（ハンコ） */
  done: boolean;
  /** いまの だんかい（いちばん ひくい 技能）。まだ あそんで いなければ null */
  stage: PicStage | null;
}

export function zukanStatus(pics: Record<string, PicStat>, e: ZukanEntry): ZukanStatus {
  const ps = e.skills.map((s) => pics[s]);
  const done = ps.every((p) => p && p.best === 2);
  const played = ps.filter((p): p is PicStat => !!p);
  return { done, stage: played.length ? (Math.min(...ps.map((p) => p?.stage ?? 0)) as PicStage) : null };
}

export const STAGE_TEXT: Record<PicStage, string> = { 0: 'え を みて れんしゅう', 1: '「？」で れんしゅう', 2: 'え なしで できる！' };
