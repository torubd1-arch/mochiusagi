// 絵で おぼえる しくみ（画面から独立。tests/unit でテスト）
//  だんかい 0：こたえが わかる 絵が そのまま でる
//  だんかい 1：絵の 数字が「？」に なる（絵の かたちで かんがえる）
//  だんかい 2：絵なし。「ヒント」を おすと 絵が でる（＝ おぼえた！）
// 1かいめで せいかいが つづくと すすみ、まちがえると ひとつ もどる。
import type { Question, Visual } from './question';

export type PicStage = 0 | 1 | 2;

export interface PicStat {
  stage: PicStage;
  /** いまの だんかいで 1かいめ せいかいが つづいた かず */
  streak: number;
  /** いちばん すすんだ だんかい（ずかんの ハンコ） */
  best: PicStage;
}

/** つぎの だんかいへ すすむのに ひつような れんぞく せいかい */
export const PIC_STEPS: Record<0 | 1, number> = { 0: 2, 1: 3 };

/** 絵で おぼえる 技能（ずかんに のる きほん） */
export const PIC_SKILLS = [
  'volume.unit.read', 'volume.base.L_dL', 'volume.base.dL_mL', 'volume.base.L_mL', 'volume.base.count', 'volume.compare.base', 'volume.order.base',
  'length.unit.read', 'length.base.cm_mm', 'length.base.m_cm', 'length.base.m_mm', 'length.compare.base', 'length.order.base',
  'clock.order.time', 'clock.dur.h_to_m', 'clock.dur.day',
] as const;
const PIC_SET = new Set<string>(PIC_SKILLS);
export const isPicSkill = (skill: string) => PIC_SET.has(skill);

export const emptyPic = (): PicStat => ({ stage: 0, streak: 0, best: 0 });

/** 1問 こたえた あとの だんかい。hintUsed：絵なしの とき ヒントを みた */
export function nextPic(prev: PicStat | undefined, firstCorrect: boolean, hintUsed: boolean): PicStat {
  const p = prev ?? emptyPic();
  if (!firstCorrect) {
    const stage = Math.max(0, p.stage - 1) as PicStage;
    return { ...p, stage, streak: 0 };
  }
  if (hintUsed || p.stage === 2) return p;
  const streak = p.streak + 1;
  if (streak >= PIC_STEPS[p.stage]) {
    const stage = (p.stage + 1) as PicStage;
    return { stage, streak: 0, best: Math.max(p.best, stage) as PicStage };
  }
  return { ...p, streak };
}

const hideDigits = (s: string) => s.replace(/\d+/g, '？');

/** 数字を「？」に した 絵（だんかい 1）。絵の かたち・かずは そのまま */
export function maskVisual(v: Visual, q: Question): Visual {
  const ans = q.explain.answerText;
  switch (v.type) {
    case 'beakers': return { ...v, items: v.items.map((it) => ({ label: it.label === ans ? hideDigits(it.label) : it.label, mL: it.mL })) };
    case 'bars': return { ...v, items: v.items.map((it) => ({ label: it.label === ans ? hideDigits(it.label) : it.label, value: it.value })) };
    case 'units': return { ...v, caption: undefined, masked: true, left: v.left.map((g) => ({ ...g, note: undefined })), right: v.right?.map((g) => ({ ...g, note: undefined })) };
    case 'unitCards': return { ...v, hide: q.key.includes('write:') ? 'symbol' : 'reading' };
    case 'pour': return { ...v, masked: true };
    case 'clocks': return { ...v, items: v.items.map((it) => ({ ...it, label: '' })) };
    case 'dayline': return { ...v, label: undefined };
    default: return v;
  }
}

/** 問題に だす 絵。hint だけの 問題は だんかいで かわる */
export function questionVisual(q: Question, stage: PicStage): { visual?: Visual; hintButton: boolean } {
  if (q.visual) return { visual: q.visual, hintButton: false };
  if (!q.hint) return { hintButton: false };
  if (stage === 0) return { visual: q.hint, hintButton: false };
  if (stage === 1) return { visual: maskVisual(q.hint, q), hintButton: false };
  return { hintButton: true };
}
