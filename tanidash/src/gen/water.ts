// 水の国（かさ：L・dL・mL）。1 L = 10 dL = 1000 mL、1 dL = 100 mL
import { fmt, q, q2, toBase, UNIT_BASE, UNIT_READING, type Unit } from '../core/units';
import type { Rng } from '../core/rng';
import { slot, type Plan, type SkillDef } from './types';
import { choice3, compareDraft, groupsOf, numberOrChoice, orderDraft, relationVisual, type Draft } from './util';

const V: Unit[] = ['L', 'dL', 'mL'];

function unitRead(rng: Rng, _prefix: 'volume' | 'length', units: Unit[]): Draft {
  const u = rng.pick(units);
  const reading = UNIT_READING[u]!;
  if (rng.chance(0.5)) {
    const c = choice3(rng, reading, units.map((x) => UNIT_READING[x]!));
    return {
      kind: 'choice', key: `read:${u}`, prompt: `「${u}」の よみかたは？`, ...c, hint: { type: 'unitCards', units },
      explain: { lines: [`${u} は「${reading}」と よむよ。`], visual: { type: 'unitCards', units, highlight: u }, answerText: reading },
    };
  }
  const c = choice3(rng, u, units);
  return {
    kind: 'choice', key: `write:${u}`, prompt: `「${reading}」を たんいの きごうで かくと？`, ...c, hint: { type: 'unitCards', units },
    explain: { lines: [`「${reading}」は ${u} と かくよ。`], visual: { type: 'unitCards', units, highlight: u }, answerText: u },
  };
}

/** 1 大きい単位 = n 小さい単位 の基本の関係（前向き・逆向き） */
function baseRel(rng: Rng, big: Unit, small: Unit, wrongNums: number[], wrongBig: number[], extraLines: string[] = []): Draft {
  const n = UNIT_BASE[big] / UNIT_BASE[small];
  if (rng.chance(0.5)) {
    const c = choice3(rng, fmt(q(n, small)), wrongNums.map((w) => fmt(q(w, small))));
    return {
      kind: 'choice', key: `rel:${big}>${small}`, prompt: `1 ${big} は なん ${small}？`, ...c, hint: relationVisual(big, small),
      explain: { lines: [`1 ${big} = ${n} ${small}`, ...extraLines], visual: relationVisual(big, small), answerText: `${n} ${small}` },
    };
  }
  const c = choice3(rng, fmt(q(1, big)), wrongBig.map((w) => fmt(q(w, big))));
  return {
    kind: 'choice', key: `rel:${small}>${big}`, prompt: `${n} ${small} は なん ${big}？`, ...c, hint: relationVisual(big, small),
    explain: { lines: [`1 ${big} = ${n} ${small}`, `だから ${n} ${small} は 1 ${big}。`, ...extraLines], visual: relationVisual(big, small), answerText: `1 ${big}` },
  };
}


/** 整数倍の換算（選択・入力） */
type Conv = { from: [number, Unit]; to: Unit };
function convCases(rng: Rng, prefix: 'volume' | 'length'): Conv {
  const n = rng.int(2, 9);
  const cases: Conv[] = prefix === 'volume'
    ? [
      { from: [n, 'dL'], to: 'mL' },
      { from: [n, 'L'], to: 'dL' },
      { from: [n * 100, 'mL'], to: 'dL' },
      { from: [n * 10, 'dL'], to: 'L' },
      { from: [n, 'L'], to: 'mL' },
    ]
    : [
      { from: [n, 'cm'], to: 'mm' },
      { from: [n, 'm'], to: 'cm' },
      { from: [n * 10, 'mm'], to: 'cm' },
      { from: [n * 100, 'cm'], to: 'm' },
      { from: [n, 'm'], to: 'mm' },
    ];
  return rng.pick(cases);
}

/** 換算の絵：大きいほうの単位の絵を ならべる */
function convVisual(c: Conv, ans: number) {
  const [n, u] = c.from;
  return UNIT_BASE[u] > UNIT_BASE[c.to] ? groupsOf(u, n, c.to) : groupsOf(c.to, ans, u);
}

function convExplain(c: Conv, ans: number): string[] {
  const [n, u] = c.from;
  const bigger = UNIT_BASE[u] > UNIT_BASE[c.to];
  const ratio = bigger ? UNIT_BASE[u] / UNIT_BASE[c.to] : UNIT_BASE[c.to] / UNIT_BASE[u];
  const rel = bigger ? `1 ${u} = ${ratio} ${c.to}` : `1 ${c.to} = ${ratio} ${u}`;
  return [rel, `だから ${fmt(q(n, u))} = ${fmt(q(ans, c.to))}`];
}

export function convChoice(rng: Rng, prefix: 'volume' | 'length'): Draft {
  const c = convCases(rng, prefix);
  const [n, u] = c.from;
  const ans = (n * UNIT_BASE[u]) / UNIT_BASE[c.to];
  const wrong = [ans * 10, ans / 10, ans * 100, ans / 100, n].filter((x) => Number.isInteger(x) && x > 0 && x <= 10000 && x !== ans);
  const ch = choice3(rng, fmt(q(ans, c.to)), wrong.map((w) => fmt(q(w, c.to))));
  return {
    kind: 'choice', key: `conv:${n}${u}>${c.to}`, prompt: `${fmt(q(n, u))} は なん ${c.to}？`, ...ch,
    explain: { lines: convExplain(c, ans), visual: convVisual(c, ans), answerText: fmt(q(ans, c.to)) },
  };
}

export function convInput(rng: Rng, prefix: 'volume' | 'length'): Draft {
  const c = convCases(rng, prefix);
  const [n, u] = c.from;
  const ans = (n * UNIT_BASE[u]) / UNIT_BASE[c.to];
  return {
    kind: 'number', key: `convin:${n}${u}>${c.to}`, prompt: '□に はいる かずは？',
    before: `${fmt(q(n, u))} =`, after: c.to, answer: ans,
    explain: { lines: convExplain(c, ans), visual: convVisual(c, ans), answerText: fmt(q(ans, c.to)) },
  };
}

function waterOrderMixed(rng: Rng, level: number): Draft {
  if (level <= 2) {
    const a = q(rng.int(1, 9) * 10, 'mL');
    const b = q(rng.int(2, 8), 'dL');
    const c = q(rng.int(1, 3), 'L');
    return orderDraft(rng, [a, b, c], `ordm2:${fmt(a)}|${fmt(b)}|${fmt(c)}`);
  }
  const k = rng.int(4, 9);
  const m = k * 100 + rng.pick([10, 20, 30, 50, 80]);
  const big = rng.chance(0.7) ? q(1, 'L') : q2(1, 'L', rng.int(1, 3), 'dL');
  const xs = [big, q(k, 'dL'), q(m, 'mL')];
  return orderDraft(rng, xs, `ordm3:${xs.map(fmt).join('|')}`);
}

function waterCompareMixed(rng: Rng): Draft {
  const same = rng.chance(0.3);
  const kind = rng.int(0, 2);
  let a, b;
  if (kind === 0) {
    const k = rng.int(2, 9);
    const d = same ? 0 : rng.pick([-50, -30, -20, 20, 30, 50]);
    a = q(k * 100 + d, 'mL');
    b = q(k, 'dL');
  } else if (kind === 1) {
    const k = same ? 10 : rng.pick([8, 9, 11, 12, 15]);
    a = q(1, 'L');
    b = q(k, 'dL');
  } else {
    const n = rng.int(1, 2);
    const d = same ? 0 : rng.pick([-200, -100, 100, 200]);
    a = q(n, 'L');
    b = q(n * 1000 + d, 'mL');
  }
  if (rng.chance(0.5)) [a, b] = [b, a];
  return compareDraft(a, b, `cmpm:${fmt(a)}|${fmt(b)}`);
}

function compoundInput(rng: Rng, prefix: 'volume' | 'length'): Draft {
  const [big, mid, small] = prefix === 'volume' ? (['L', 'dL', 'mL'] as Unit[]) : (['m', 'cm', 'mm'] as Unit[]);
  const v = rng.int(0, 2);
  if (prefix === 'volume') {
    if (v === 0) {
      const a = rng.int(1, 3), b = rng.int(1, 9);
      return numQ(`cmpd:${a}${big}${b}${mid}`, `${a} ${big} ${b} ${mid} =`, mid, a * 10 + b, [`1 ${big} = 10 ${mid}`, `${a} ${big} = ${a * 10} ${mid}、${a * 10} + ${b} = ${a * 10 + b}`], groupsOf(big, a, mid, { u: mid, n: b }));
    }
    if (v === 1) {
      const a = rng.int(1, 3), b = rng.int(1, 9);
      return numQ(`cmpd2:${a * 10 + b}${mid}`, `${a * 10 + b} ${mid} = ${a} ${big}`, mid, b, [`1 ${big} = 10 ${mid}`, `${a * 10 + b} ${mid} = ${a} ${big} と ${b} ${mid}`], groupsOf(big, a, mid, { u: mid, n: b }));
    }
    const a = 1, b = rng.int(1, 9);
    return numQ(`cmpd3:${a}${big}${b}`, `${a} ${big} ${b * 100} ${small} =`, small, a * 1000 + b * 100, [`1 ${big} = 1000 ${small}`, `1000 + ${b * 100} = ${1000 + b * 100}`], groupsOf(big, a, small, { u: small, n: b * 100 }));
  }
  if (v === 0) {
    const a = rng.int(1, 2), b = rng.int(1, 9) * 10 + rng.pick([0, 5]);
    return numQ(`cmpd:${a}${big}${b}`, `${a} ${big} ${b} ${mid} =`, mid, a * 100 + b, [`1 ${big} = 100 ${mid}`, `${a * 100} + ${b} = ${a * 100 + b}`], groupsOf(big, a, mid, { u: mid, n: b }));
  }
  if (v === 1) {
    const b = rng.int(11, 99);
    return numQ(`cmpd2:${100 + b}`, `${100 + b} ${mid} = 1 ${big}`, mid, b, [`1 ${big} = 100 ${mid}`, `${100 + b} ${mid} = 1 ${big} と ${b} ${mid}`], groupsOf(big, 1, mid, { u: mid, n: b }));
  }
  const a = rng.int(2, 9), b = rng.int(1, 9);
  return numQ(`cmpd3:${a}${mid}${b}`, `${a} ${mid} ${b} ${small} =`, small, a * 10 + b, [`1 ${mid} = 10 ${small}`, `${a * 10} + ${b} = ${a * 10 + b}`], groupsOf(mid, a, small, { u: small, n: b }));
}

function numQ(key: string, before: string, after: Unit, answer: number, lines: string[], visual: ReturnType<typeof groupsOf>): Draft {
  return { kind: 'number', key, prompt: '□に はいる かずは？', before, after, answer, explain: { lines, visual, answerText: `${answer} ${after}` } };
}

function compoundChoice(rng: Rng, prefix: 'volume' | 'length'): Draft {
  const [big, mid] = prefix === 'volume' ? (['L', 'dL'] as Unit[]) : (['m', 'cm'] as Unit[]);
  const r = prefix === 'volume' ? 10 : 100;
  const a = rng.int(1, 3);
  const b = prefix === 'volume' ? rng.int(1, 9) : rng.int(1, 9) * 10 + rng.pick([0, 5]);
  const x = a * r + b;
  const correct = `${a} ${big} ${b} ${mid}`;
  const pool = [`${x} ${big}`, `${a} ${big} ${b * 10} ${mid}`, `${a + 1} ${big} ${b} ${mid}`, `${b} ${big} ${a} ${mid}`];
  const c = choice3(rng, correct, pool);
  return {
    kind: 'choice', key: `cmpc:${x}${mid}`, prompt: `${x} ${mid} と おなじ ものは？`, ...c,
    explain: { lines: [`1 ${big} = ${r} ${mid}`, `${x} ${mid} = ${a * r} ${mid} と ${b} ${mid} = ${correct}`], visual: groupsOf(big, a, mid, { u: mid, n: b }), answerText: correct },
  };
}

/** 単位えらび（あいまいにならない身近なもの） */
export function unitChoose(rng: Rng, items: { emoji: string; what: string; n: number; u: Unit }[], units: Unit[]): Draft {
  const it = rng.pick(items);
  const c = choice3(rng, it.u, units);
  const right = it.n * UNIT_BASE[it.u];
  const other = units.filter((u) => u !== it.u).map((u) => `${it.n} ${u} だと ${it.n * UNIT_BASE[u] > right ? 'おおきすぎる' : 'ちいさすぎる'}。`);
  return {
    kind: 'choice', key: `unit:${it.what}`, prompt: `${it.what}は ${it.n}（　）。あう たんいは？`, ...c,
    visual: { type: 'scene', emoji: it.emoji, caption: `${it.what}：${it.n}（　）` },
    explain: { lines: [`${it.what}は ${it.n} ${it.u} くらい。`, ...other], visual: { type: 'scene', emoji: it.emoji, caption: `${it.what}：${it.n} ${it.u}` }, extra: { type: 'unitCards', units, highlight: it.u }, answerText: it.u },
  };
}

const WATER_ITEMS = [
  { emoji: '🧴', what: 'ペットボトル 1本の 水', n: 500, u: 'mL' as Unit },
  { emoji: '🥛', what: 'きゅうしょくの ぎゅうにゅう 1本', n: 2, u: 'dL' as Unit },
  { emoji: '🛁', what: 'おふろの おゆ', n: 200, u: 'L' as Unit },
  { emoji: '🥄', what: 'スプーン 1ぱいの くすり', n: 5, u: 'mL' as Unit },
  { emoji: '🍵', what: 'ゆのみ 1ぱいの おちゃ', n: 1, u: 'dL' as Unit },
  { emoji: '🪣', what: 'おおきな バケツ いっぱいの 水', n: 8, u: 'L' as Unit },
  { emoji: '💧', what: 'めぐすり 1本', n: 10, u: 'mL' as Unit },
];

export const WATER_SKILLS: SkillDef[] = [
  { id: 'volume.unit.read', world: 'water', name: 'かさの たんいの よみかた', gen: (r) => unitRead(r, 'volume', V) },
  {
    id: 'volume.base.L_dL', world: 'water', name: '1 L = 10 dL',
    gen: (r) => {
      if (r.chance(0.34)) {
        const c = choice3(r, '1 L', ['10 L', '10 mL', '1 dL']);
        return {
          kind: 'choice', key: 'pour:dL>L', prompt: '1 dL の コップ 10ぱいぶんの かさは？', ...c,
          visual: { type: 'pour', small: '1 dL', count: 10, big: '?' },
          explain: { lines: ['1 dL が 10こで 1 L。', '1 L = 10 dL'], visual: { type: 'pour', small: '1 dL', count: 10, big: '1 L' }, answerText: '1 L' },
        };
      }
      return baseRel(r, 'L', 'dL', [100, 1000, 1], [10, 100], ['1 dL の コップ 10ぱいで 1 L。']);
    },
  },
  { id: 'volume.base.dL_mL', world: 'water', name: '1 dL = 100 mL', gen: (r) => baseRel(r, 'dL', 'mL', [10, 1000], [10, 100]) },
  { id: 'volume.base.L_mL', world: 'water', name: '1 L = 1000 mL', gen: (r) => baseRel(r, 'L', 'mL', [100, 10, 10000], [10, 100]) },
  {
    id: 'volume.base.count', world: 'water', name: 'いくつ あつめると 1 L / 1 dL',
    gen: (r, lv) => {
      const v = r.int(0, 2);
      const cases = [
        { key: 'cnt:dL>L', text: '1 dL の コップで なんばい くむと 1 L に なる？', lines: ['1 L = 10 dL', '1 dL を 10ぱいで 1 L。'], pour: { small: '1 dL', count: 10, big: '1 L' } },
        { key: 'cnt:100mL>L', text: '100 mL の コップで なんばい くむと 1 L に なる？', lines: ['1 L = 1000 mL', '100 mL を 10ぱいで 1000 mL = 1 L。'], pour: { small: '100 mL', count: 10, big: '1 L' } },
        { key: 'cnt:10mL>dL', text: '10 mL ずつ いれると、なんかいで 1 dL に なる？', lines: ['1 dL = 100 mL', '10 mL を 10かいで 100 mL = 1 dL。'], pour: { small: '10 mL', count: 10, big: '1 dL' } },
      ][v];
      return numberOrChoice(r, lv, {
        kind: 'number', key: cases.key, prompt: cases.text, before: '', after: v === 2 ? 'かい' : 'はい', answer: 10, hint: { type: 'pour', ...cases.pour },
        explain: { lines: cases.lines, visual: { type: 'pour', ...cases.pour }, answerText: v === 2 ? '10かい' : '10ぱい' },
      }, [100, 1, 5, 1000]);
    },
  },
  {
    id: 'volume.compare.base', world: 'water', name: 'L・dL・mL の おおきさくらべ',
    gen: (r) => {
      const pairs = [
        [q(1, 'L'), q(1, 'dL')], [q(1, 'L'), q(1, 'mL')], [q(1, 'dL'), q(1, 'mL')],
        [q(1, 'L'), q(10, 'dL')], [q(1, 'dL'), q(100, 'mL')], [q(1, 'L'), q(1000, 'mL')],
      ];
      let [a, b] = r.pick(pairs);
      if (r.chance(0.5)) [a, b] = [b, a];
      return compareDraft(a, b, `cmpb:${fmt(a)}|${fmt(b)}`);
    },
  },
  { id: 'volume.order.base', world: 'water', name: '1 mL・1 dL・1 L の じゅんばん', gen: (r) => orderDraft(r, [q(1, 'L'), q(1, 'dL'), q(1, 'mL')], 'ordb') },
  { id: 'volume.convert.choice', world: 'water', name: 'かさの たんいの かきかえ（えらぶ）', gen: (r) => convChoice(r, 'volume') },
  { id: 'volume.convert.input', world: 'water', name: 'かさの たんいの かきかえ（かずを いれる）', gen: (r) => convInput(r, 'volume') },
  {
    id: 'volume.compare.same', world: 'water', name: 'おなじ たんいで くらべる',
    gen: (r) => {
      const u = r.pick(V);
      const mul = u === 'mL' ? 100 : 1;
      const a = r.int(1, 9) * mul;
      const b = r.chance(0.3) ? a : r.int(1, 9) * mul;
      return compareDraft(q(a, u), q(b, u), `cmps:${a}|${b}${u}`);
    },
  },
  { id: 'volume.order.mixed', world: 'water', name: 'ちがう たんいの かさを ならべる', gen: (r, lv) => waterOrderMixed(r, lv) },
  { id: 'volume.compare.mixed', world: 'water', name: 'ちがう たんいで くらべる', gen: (r) => waterCompareMixed(r) },
  { id: 'volume.compound.input', world: 'water', name: '1 L 2 dL の かきかえ（かずを いれる）', gen: (r) => compoundInput(r, 'volume') },
  { id: 'volume.compound.choice', world: 'water', name: '1 L 2 dL の かきかえ（えらぶ）', gen: (r) => compoundChoice(r, 'volume') },
  { id: 'volume.unit.choose', world: 'water', name: 'あう たんいを えらぶ（かさ）', gen: (r) => unitChoose(r, WATER_ITEMS, V) },
];

export const WATER_PLAN: Plan = {
  1: [
    ...slot('intro', 'volume.unit.read', 'volume.base.L_dL'),
    ...slot('basic', 'volume.base.dL_mL', 'volume.base.L_mL', 'volume.base.L_dL', 'volume.unit.read'),
    ...slot('applied', 'volume.base.count', 'volume.compare.base', 'volume.compare.base'),
    ...slot('boss', 'volume.order.base'),
  ],
  2: [
    ...slot('intro', 'volume.base.L_dL', 'volume.base.dL_mL'),
    ...slot('basic', 'volume.convert.choice', 'volume.convert.input', 'volume.convert.choice', 'volume.convert.input'),
    ...slot('applied', 'volume.compare.same', 'volume.compare.same', 'volume.convert.input'),
    ...slot('boss', 'volume.order.mixed'),
  ],
  3: [
    ...slot('intro', 'volume.convert.choice', 'volume.convert.input'),
    ...slot('basic', 'volume.compare.mixed', 'volume.compound.input', 'volume.compare.mixed', 'volume.compound.choice'),
    ...slot('applied', 'volume.unit.choose', 'volume.compare.mixed', 'volume.compound.input'),
    ...slot('boss', 'volume.order.mixed'),
  ],
};

export { unitRead, baseRel, compoundInput, compoundChoice, toBase };
