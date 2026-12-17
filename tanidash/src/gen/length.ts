// 長さの国（m・cm・mm）。1 m = 100 cm、1 cm = 10 mm、1 m = 1000 mm
import { fmt, q, q2, type Unit } from '../core/units';
import type { Rng } from '../core/rng';
import type { Visual } from '../core/question';
import { slot, type Plan, type SkillDef } from './types';
import { choice3, compareDraft, groupsOf, numberOrChoice, orderDraft, type Draft } from './util';
import { baseRel, compoundChoice, compoundInput, convChoice, convInput, unitChoose, unitRead } from './water';

const LEN: Unit[] = ['m', 'cm', 'mm'];
const THINGS = ['えんぴつ', 'けしゴム', 'クリップ', 'くぎ', 'ストロー', 'テープ'];

const cmmm = (mm: number) => (mm % 10 === 0 ? `${mm / 10} cm` : mm < 10 ? `${mm} mm` : `${Math.floor(mm / 10)} cm ${mm % 10} mm`);

function ruler(fromMm: number, toMm: number, startMm: number, endMm: number, item: string): Visual {
  return { type: 'ruler', fromMm, toMm, startMm, endMm, item };
}

/** 0 から はかる（cm ちょうど） */
function rulerCm(rng: Rng, level: number): Draft {
  const k = rng.int(2, 12);
  const item = rng.pick(THINGS);
  const v = ruler(0, 150, 0, k * 10, item);
  return numberOrChoice(rng, level, {
    kind: 'number', key: `rcm:${k}`, prompt: `${item}の ながさは なん cm？`, visual: v, before: '', after: 'cm', answer: k,
    explain: { lines: ['0 の めもりから はかるよ。', `1 cm の めもりが ${k}こ → ${k} cm`], visual: v, extra: groupsOf('cm', k, 'mm'), answerText: `${k} cm` },
  }, [k + 1, k - 1, k * 10, k + 2]);
}

/** 0 から はかる（cm と mm） */
function rulerCmMm(rng: Rng): Draft {
  const k = rng.int(2, 11);
  const j = rng.int(1, 9);
  const mm = k * 10 + j;
  const item = rng.pick(THINGS);
  const v = ruler(0, 150, 0, mm, item);
  const correct = `${k} cm ${j} mm`;
  const pool = [`${k + 1} cm ${j} mm`, `${k} cm ${10 - j === j ? (j % 9) + 1 : 10 - j} mm`, `${j} cm ${k} mm`, `${k} cm`];
  const c = choice3(rng, correct, pool);
  return {
    kind: 'choice', key: `rcmmm:${mm}`, prompt: `${item}の ながさは？`, visual: v, ...c,
    explain: { lines: [`1 cm の めもりが ${k}こで ${k} cm。`, `のこりの ちいさい めもり（1 mm）が ${j}こ → ${correct}`], visual: v, extra: groupsOf('cm', k, 'mm', { u: 'mm', n: j }), answerText: correct },
  };
}

/** mm で こたえる */
function rulerMm(rng: Rng, level: number): Draft {
  const k = rng.int(1, 9);
  const j = rng.int(1, 9);
  const mm = k * 10 + j;
  const item = rng.pick(THINGS);
  const v = ruler(0, 100, 0, mm, item);
  return numberOrChoice(rng, level, {
    kind: 'number', key: `rmm:${mm}`, prompt: `${item}の ながさは なん mm？`, visual: v, before: '', after: 'mm', answer: mm,
    explain: { lines: ['1 cm = 10 mm', `${k} cm ${j} mm = ${k * 10} mm + ${j} mm = ${mm} mm`], visual: v, extra: groupsOf('cm', k, 'mm', { u: 'mm', n: j }), answerText: `${mm} mm` },
  }, [k + j, mm + 10, mm - 10, k * 100 + j]);
}

/** 0 から はじまらない ものさし */
function rulerOffset(rng: Rng, level: number): Draft {
  const s = rng.int(1, 4);
  const k = rng.int(2, 8);
  const j = level >= 3 ? rng.int(1, 9) : 0;
  const startMm = s * 10;
  const endMm = startMm + k * 10 + j;
  const item = rng.pick(THINGS);
  const v = ruler(0, 150, startMm, endMm, item);
  const correct = cmmm(k * 10 + j);
  const pool = [cmmm(endMm), cmmm((k + 1) * 10 + j), cmmm((k - 1) * 10 + j), cmmm(startMm)];
  const c = choice3(rng, correct, pool);
  return {
    kind: 'choice', key: `roff:${s}:${k}:${j}`, prompt: `${item}の ながさは？（0から はじまって いないよ）`, visual: v, ...c,
    explain: {
      lines: [`${item}は ${cmmm(startMm)} の めもりから ${cmmm(endMm)} の めもりまで。`, `${s} cm から 1 cm の めもりを かぞえると ${correct}。`],
      visual: v, answerText: correct,
    },
  };
}

function lengthOrderMixed(rng: Rng, level: number): Draft {
  if (level <= 2) {
    const a = q(rng.int(1, 9) * 10 + 5, 'mm');
    const b = q(rng.int(2, 9) * 10, 'cm');
    const c = q(rng.int(1, 3), 'm');
    return orderDraft(rng, [a, b, c], `lordm2:${fmt(a)}|${fmt(b)}|${fmt(c)}`);
  }
  // 1000 mm 前後の ちかい あたい（mm は 1の位が 0 でないので cm と かさならない）
  const xs = [q(1, 'm'), q(rng.int(85, 99), 'cm'), q(rng.int(80, 99) * 10 + rng.int(1, 9), 'mm')];
  return orderDraft(rng, xs, `lordm3:${xs.map(fmt).join('|')}`);
}

function lengthCompareMixed(rng: Rng): Draft {
  const same = rng.chance(0.3);
  const kind = rng.int(0, 2);
  let a, b;
  if (kind === 0) {
    // 85 mm と 9 cm など
    const k = rng.int(2, 9);
    const d = same ? 0 : rng.pick([-5, -3, -1, 1, 3, 5]);
    a = q(k * 10 + d, 'mm');
    b = q(k, 'cm');
  } else if (kind === 1) {
    const k = same ? 100 : rng.pick([90, 95, 99, 101, 105, 110]);
    a = q(1, 'm');
    b = q(k, 'cm');
  } else {
    const n = rng.int(1, 2);
    const c = rng.pick([10, 20, 30, 50]);
    const d = same ? 0 : rng.pick([-10, -5, 5, 10]);
    a = q2(n, 'm', c, 'cm');
    b = q(n * 100 + c + d, 'cm');
  }
  if (rng.chance(0.5)) [a, b] = [b, a];
  return compareDraft(a, b, `lcmpm:${fmt(a)}|${fmt(b)}`);
}

const LENGTH_ITEMS = [
  { emoji: '✏️', what: 'えんぴつの ながさ', n: 15, u: 'cm' as Unit },
  { emoji: '🐜', what: 'ありの ながさ', n: 5, u: 'mm' as Unit },
  { emoji: '🏊', what: 'プールの ながさ', n: 25, u: 'm' as Unit },
  { emoji: '🪑', what: 'つくえの たかさ', n: 70, u: 'cm' as Unit },
  { emoji: '📓', what: 'ノートの あつさ', n: 5, u: 'mm' as Unit },
  { emoji: '🏫', what: 'こくばんの よこの ながさ', n: 4, u: 'm' as Unit },
  { emoji: '🪙', what: '1円玉の さしわたし', n: 2, u: 'cm' as Unit },
];

export const LENGTH_SKILLS: SkillDef[] = [
  { id: 'length.unit.read', world: 'length', name: 'ながさの たんいの よみかた', gen: (r) => unitRead(r, 'length', LEN) },
  { id: 'length.base.cm_mm', world: 'length', name: '1 cm = 10 mm', gen: (r) => baseRel(r, 'cm', 'mm', [100, 1000, 1], [10, 100]) },
  { id: 'length.base.m_cm', world: 'length', name: '1 m = 100 cm', gen: (r) => baseRel(r, 'm', 'cm', [10, 1000, 1], [10, 100]) },
  { id: 'length.base.m_mm', world: 'length', name: '1 m = 1000 mm', gen: (r) => baseRel(r, 'm', 'mm', [100, 10, 10000], [10, 100]) },
  { id: 'length.ruler.cm', world: 'length', name: 'ものさしで はかる（cm）', gen: (r, lv) => rulerCm(r, lv) },
  { id: 'length.ruler.cmmm', world: 'length', name: 'ものさしで はかる（cm と mm）', gen: (r) => rulerCmMm(r) },
  { id: 'length.ruler.mm', world: 'length', name: 'ものさしで はかる（mm で こたえる）', gen: (r, lv) => rulerMm(r, lv) },
  { id: 'length.ruler.offset', world: 'length', name: '0から はじまらない ものさし', gen: (r, lv) => rulerOffset(r, lv) },
  {
    id: 'length.compare.base', world: 'length', name: 'm・cm・mm の おおきさくらべ',
    gen: (r) => {
      const pairs = [
        [q(1, 'm'), q(1, 'cm')], [q(1, 'cm'), q(1, 'mm')], [q(1, 'm'), q(1, 'mm')],
        [q(1, 'cm'), q(10, 'mm')], [q(1, 'm'), q(100, 'cm')], [q(1, 'm'), q(1000, 'mm')],
      ];
      let [a, b] = r.pick(pairs);
      if (r.chance(0.5)) [a, b] = [b, a];
      return compareDraft(a, b, `lcmpb:${fmt(a)}|${fmt(b)}`);
    },
  },
  { id: 'length.order.base', world: 'length', name: '1 mm・1 cm・1 m の じゅんばん', gen: (r) => orderDraft(r, [q(1, 'm'), q(1, 'cm'), q(1, 'mm')], 'lordb') },
  { id: 'length.convert.choice', world: 'length', name: 'ながさの たんいの かきかえ（えらぶ）', gen: (r) => convChoice(r, 'length') },
  { id: 'length.convert.input', world: 'length', name: 'ながさの たんいの かきかえ（かずを いれる）', gen: (r) => convInput(r, 'length') },
  {
    id: 'length.compare.same', world: 'length', name: 'おなじ たんいで くらべる（ながさ）',
    gen: (r) => {
      const u = r.pick(LEN);
      const a = r.int(2, 30);
      const b = r.chance(0.3) ? a : r.int(2, 30);
      return compareDraft(q(a, u), q(b, u), `lcmps:${a}|${b}${u}`);
    },
  },
  { id: 'length.order.mixed', world: 'length', name: 'ちがう たんいの ながさを ならべる', gen: (r, lv) => lengthOrderMixed(r, lv) },
  { id: 'length.compare.mixed', world: 'length', name: 'ちがう たんいで くらべる（ながさ）', gen: (r) => lengthCompareMixed(r) },
  { id: 'length.compound.input', world: 'length', name: '1 m 20 cm の かきかえ（かずを いれる）', gen: (r) => compoundInput(r, 'length') },
  { id: 'length.compound.choice', world: 'length', name: '1 m 20 cm の かきかえ（えらぶ）', gen: (r) => compoundChoice(r, 'length') },
  { id: 'length.unit.choose', world: 'length', name: 'あう たんいを えらぶ（ながさ）', gen: (r) => unitChoose(r, LENGTH_ITEMS, LEN) },
];

export const LENGTH_PLAN: Plan = {
  1: [
    ...slot('intro', 'length.unit.read', 'length.base.cm_mm'),
    ...slot('basic', 'length.ruler.cm', 'length.base.m_cm', 'length.ruler.cmmm', 'length.base.m_mm'),
    ...slot('applied', 'length.ruler.mm', 'length.compare.base', 'length.compare.base'),
    ...slot('boss', 'length.order.base'),
  ],
  2: [
    ...slot('intro', 'length.base.cm_mm', 'length.ruler.cmmm'),
    ...slot('basic', 'length.convert.choice', 'length.convert.input', 'length.ruler.offset', 'length.convert.input'),
    ...slot('applied', 'length.compare.same', 'length.ruler.mm', 'length.convert.choice'),
    ...slot('boss', 'length.order.mixed'),
  ],
  3: [
    ...slot('intro', 'length.convert.choice', 'length.convert.input'),
    ...slot('basic', 'length.compare.mixed', 'length.compound.input', 'length.ruler.offset', 'length.compound.choice'),
    ...slot('applied', 'length.unit.choose', 'length.compare.mixed', 'length.compound.input'),
    ...slot('boss', 'length.order.mixed'),
  ],
};
