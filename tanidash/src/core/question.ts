// 問題の型と採点。画面からは独立（tests/ でテストする）。
import type { Tier } from '../config';
import { sameOnDial, type ClockTime, type Unit } from './units';

export type World = 'water' | 'clock' | 'length';
export type CourseWorld = World | 'mix';
export type Level = 1 | 2 | 3;

/** 図。量の比が正しくなるように描く（見た目の形で量を決めさせない） */
export type Visual =
  /** 同じ形のビーカーに、基準単位（mL）に比例した量を入れて並べる。sub は そろえた単位での量 */
  | { type: 'beakers'; items: { label: string; mL: number; sub?: string }[] }
  /** 単位の絵（1 L のパック・1 dL のコップ・1 m のテープ・時計 など）を かずだけ ならべる。right があれば 左 = 右 */
  | { type: 'units'; left: UnitGroup[]; right?: UnitGroup[]; caption?: string; list?: boolean; masked?: boolean }
  /** 単位カード（絵・きごう・よみかた）。highlight を目立たせる */
  | { type: 'unitCards'; units: Unit[]; highlight?: Unit; hide?: 'reading' | 'symbol' }
  /** 1日の帯（午前・正午・午後）と、その時刻の位置 */
  | { type: 'dayline'; time: ClockTime; label?: string }
  /** 時計の上に、from から to まで長い針が すすんだ ぶんを色でぬる（60分まで） */
  | { type: 'clockSpan'; from: ClockTime; to: ClockTime; label: string }
  /** 小さなますを n こ並べて大きなますに入れる（1 dL × 10 = 1 L など） */
  | { type: 'pour'; small: string; count: number; big: string; masked?: boolean }
  /** 長さの棒（mm に比例） */
  | { type: 'bars'; dim: 'length' | 'time'; items: { label: string; value: number; sub?: string }[] }
  | { type: 'clock'; time: ClockTime; label?: string }
  | { type: 'clocks'; items: { time: ClockTime; label: string }[] }
  /** ものさし：fromMm〜toMm の範囲の目盛り、物は startMm〜endMm */
  | { type: 'ruler'; fromMm: number; toMm: number; startMm: number; endMm: number; item?: string }
  /** ものの絵（絵文字）と説明 */
  | { type: 'scene'; emoji: string; caption: string }
  /** 単位の関係のはしご（1 L = 10 dL = 1000 mL など） */
  | { type: 'ladder'; dim: 'volume' | 'length' | 'time' };

/** 単位の絵の まとまり。note は 絵1つぶんの ちがう単位での量（例 1 L の下に「10 dL」） */
export interface UnitGroup {
  u: Unit;
  n: number;
  note?: string;
}

export interface Explain {
  /** 短い理由（1〜3行） */
  lines: string[];
  visual?: Visual;
  /** 2つめの絵（あれば） */
  extra?: Visual;
  /** 正しい答えの表示 */
  answerText: string;
}

export interface ChoiceOption {
  label: string;
  visual?: Visual;
}

interface Base {
  /** 生成ごとの一意な id */
  id: string;
  /** 同じセッションで同じ問題を出さないための鍵 */
  key: string;
  skill: string;
  world: World;
  level: Level;
  tier: Tier;
  prompt: string;
  visual?: Visual;
  /** 絵で おぼえる 技能の ヒントの絵（visual が ないとき）。だんかいに おうじて そのまま・？つき・ヒントボタン で だす（core/pics） */
  hint?: Visual;
  explain: Explain;
}

export type ChoiceQ = Base & { kind: 'choice'; choices: ChoiceOption[]; answer: number };
/** 「左・同じ・右」の3択。prompt は大きい（多い・長い）方を聞く */
export type CompareQ = Base & { kind: 'compare'; left: string; right: string; answer: 'left' | 'same' | 'right' };
/** 小さい（少ない・短い・早い）順にタップ */
export type OrderQ = Base & { kind: 'order'; items: string[]; answer: number[] };
export type NumberQ = Base & { kind: 'number'; answer: number; before?: string; after: string };
/** 針を動かして指定の時刻に合わせる */
export type ClockSetQ = Base & { kind: 'clockSet'; target: ClockTime; start: ClockTime; step: 1 | 5 };

export type Question = ChoiceQ | CompareQ | OrderQ | NumberQ | ClockSetQ;

export type Response =
  | { kind: 'choice'; index: number }
  | { kind: 'compare'; side: 'left' | 'same' | 'right' }
  | { kind: 'order'; order: number[] }
  | { kind: 'number'; value: number }
  | { kind: 'clockSet'; time: ClockTime };

export function isCorrect(qn: Question, r: Response): boolean {
  if (qn.kind !== r.kind) return false;
  switch (qn.kind) {
    case 'choice': return (r as { index: number }).index === qn.answer;
    case 'compare': return (r as { side: string }).side === qn.answer;
    case 'order': {
      const o = (r as { order: number[] }).order;
      return o.length === qn.answer.length && o.every((v, i) => v === qn.answer[i]);
    }
    case 'number': return (r as { value: number }).value === qn.answer;
    case 'clockSet': return sameOnDial((r as { time: ClockTime }).time, qn.target);
  }
}

/** 正しい答えの応答（テストや「答えを一緒に確認」で使う） */
export function correctResponse(qn: Question): Response {
  switch (qn.kind) {
    case 'choice': return { kind: 'choice', index: qn.answer };
    case 'compare': return { kind: 'compare', side: qn.answer };
    case 'order': return { kind: 'order', order: [...qn.answer] };
    case 'number': return { kind: 'number', value: qn.answer };
    case 'clockSet': return { kind: 'clockSet', time: { ...qn.target } };
  }
}

export function worldOfSkill(skill: string): World {
  const head = skill.split('.')[0];
  if (head === 'volume') return 'water';
  if (head === 'clock') return 'clock';
  if (head === 'length') return 'length';
  throw new Error(`unknown skill ${skill}`);
}
