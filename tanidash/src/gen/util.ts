// 問題づくりの共通部品
import type { Rng } from '../core/rng';
import type { ChoiceOption, Explain, Question, UnitGroup, Visual } from '../core/question';
import { DIM_UNITS, UNIT_BASE, dimOf, fmt, fmtDuration, fmtPart, q, toBase, type Qty, type Unit } from '../core/units';

/** 生成関数が返すもの（id・world・level・tier・skill は組み立て側が付ける） */
type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;
export type Draft = DistributiveOmit<Question, 'id' | 'world' | 'level' | 'tier' | 'skill'>;

/** 正解1つと、まぎらわしい候補から2つを選んで3択にする。候補が足りなければエラー */
export function choice3(rng: Rng, correct: string, pool: string[]): { choices: ChoiceOption[]; answer: number } {
  const ds = [...new Set(pool.filter((x) => x !== correct))];
  if (ds.length < 2) throw new Error(`choice3: 選択肢が足りません（${correct}）`);
  const picked = rng.shuffle(ds).slice(0, 2);
  const all = rng.shuffle([correct, ...picked]);
  return { choices: all.map((label) => ({ label })), answer: all.indexOf(correct) };
}

/** 絵（時計など）の3択 */
export function choice3Visual(rng: Rng, correct: ChoiceOption, wrong: ChoiceOption[]): { choices: ChoiceOption[]; answer: number } {
  const all = rng.shuffle([correct, ...wrong.slice(0, 2)]);
  return { choices: all, answer: all.indexOf(correct) };
}

const NOUN = { volume: 'おおい', length: 'ながい', time: 'ながい' } as const;
const NOUN_SMALL = { volume: 'すくない', length: 'みじかい', time: 'みじかい' } as const;

export function bigWord(x: Qty) {
  return NOUN[dimOf(x)];
}

/** 図：量の比が正しい図。単位がまざるときは、いちばん小さい単位に そろえた量も そえる */
export function qtyVisual(items: { label: string; x: Qty }[]): Visual {
  const d = dimOf(items[0].x);
  const u = items.flatMap((it) => it.x.parts.map((p) => p.u)).reduce((m, uu) => (UNIT_BASE[uu] < UNIT_BASE[m] ? uu : m));
  const sub = (x: Qty) => (isSimple(x, u) ? undefined : `＝ ${inUnit(x, u)}`);
  if (d === 'volume') return { type: 'beakers', items: items.map((it) => ({ label: it.label, mL: toBase(it.x), sub: sub(it.x) })) };
  return { type: 'bars', dim: d, items: items.map((it) => ({ label: it.label, value: toBase(it.x), sub: sub(it.x) })) };
}

/** Lv1 の ヒントの絵。大きさが 10倍いじょう ちがうときは 単位の絵（パック・コップ・スプーン など）で ならべる */
export function hintVisual(xs: Qty[]): Visual {
  const bs = xs.map(toBase);
  const simple = xs.every((x) => x.parts.length === 1 && x.parts[0].n === 1);
  if (simple && Math.max(...bs) / Math.min(...bs) >= 10 && dimOf(xs[0]) !== 'time') {
    const u = xs.map((x) => x.parts[0].u).reduce((m, uu) => (UNIT_BASE[uu] < UNIT_BASE[m] ? uu : m));
    return {
      type: 'units', list: true,
      left: xs.map((x) => ({ u: x.parts[0].u, n: 1, note: x.parts[0].u === u ? undefined : `＝ ${inUnit(x, u)}` })),
    };
  }
  return qtyVisual(xs.map((x) => ({ label: fmt(x), x })));
}

/** 数を入れる問題。いちばんやさしいレベル（Lv1）では 3択に かえる */
export function numberOrChoice(rng: Rng, level: number, d: Extract<Draft, { kind: 'number' }>, wrong: number[]): Draft {
  if (level >= 2) return d;
  const metric = ['L', 'dL', 'mL', 'm', 'cm', 'mm'].includes(d.after);
  const lab = (n: number) => (metric ? `${n} ${d.after}` : `${n}${d.after}`);
  const c = choice3(rng, lab(d.answer), wrong.filter((w) => Number.isInteger(w) && w > 0 && w !== d.answer).map(lab));
  return { kind: 'choice', key: `c:${d.key}`, prompt: d.prompt, visual: d.visual, hint: d.hint, ...c, explain: d.explain };
}

/** 2つの量を同じ単位（小さい方）にそろえた表示 */
function commonUnit(a: Qty, b: Qty): Unit {
  const units = [...a.parts, ...b.parts].map((p) => p.u);
  return units.reduce((m, u) => (UNIT_BASE[u] < UNIT_BASE[m] ? u : m));
}

function inUnit(x: Qty, u: Unit): string {
  if (dimOf(x) === 'time' && u === '分') return fmtDuration(toBase(x), 'm');
  return fmt(q(toBase(x) / UNIT_BASE[u], u));
}

const isSimple = (x: Qty, u: Unit) => x.parts.length === 1 && x.parts[0].u === u;

/** 「左・同じ・右」の比較問題（大きい方を選ぶ。同じなら「おなじ」） */
export function compareDraft(a: Qty, b: Qty, key: string): Draft {
  const A = toBase(a);
  const B = toBase(b);
  if (dimOf(a) !== dimOf(b)) throw new Error('ちがう種類の量は比べない');
  const answer = A === B ? 'same' : A > B ? 'left' : 'right';
  const u = commonUnit(a, b);
  const lines: string[] = [];
  const conv = [a, b].filter((x) => !isSimple(x, u)).map((x) => `${fmt(x)} = ${inUnit(x, u)}`);
  if (conv.length) lines.push(`${conv.join('、')}。`);
  const la = inUnit(a, u);
  const lb = inUnit(b, u);
  const diff = Math.abs(A - B) / UNIT_BASE[u];
  const word = bigWord(a);
  if (answer === 'same') lines.push(`${la} と ${lb} は おなじ。`);
  else {
    const big = answer === 'left' ? fmt(a) : fmt(b);
    const diffText = dimOf(a) === 'time' && u === '分' ? fmtDuration(diff * UNIT_BASE[u], 'm') : fmt(q(diff, u));
    lines.push(`${la} と ${lb} → ${big} のほうが ${diffText} ${word}。`);
  }
  return {
    kind: 'compare',
    key,
    prompt: `${word}のは どっち？（おなじなら「おなじ」）`,
    left: fmt(a),
    right: fmt(b),
    answer,
    hint: hintVisual([a, b]),
    explain: {
      lines,
      visual: qtyVisual([{ label: fmt(a), x: a }, { label: fmt(b), x: b }]),
      answerText: answer === 'same' ? 'おなじ' : answer === 'left' ? `ひだり（${fmt(a)}）` : `みぎ（${fmt(b)}）`,
    },
  };
}

/** 小さい順にタップする問題。値は必ずちがうこと */
export function orderDraft(rng: Rng, xs: Qty[], key: string): Draft {
  const bases = xs.map(toBase);
  if (new Set(bases).size !== bases.length) throw new Error('並べ替えに同じ量は入れない');
  const shown = rng.shuffle(xs);
  const sorted = [...shown].map((x, i) => ({ x, i })).sort((p, r) => toBase(p.x) - toBase(r.x));
  const d = dimOf(xs[0]);
  const small = NOUN_SMALL[d];
  const u = xs.flatMap((x) => x.parts.map((p) => p.u)).reduce((m, uu) => (UNIT_BASE[uu] < UNIT_BASE[m] ? uu : m));
  const conv = shown.filter((x) => !isSimple(x, u)).map((x) => `${fmt(x)} = ${inUnit(x, u)}`);
  return {
    kind: 'order',
    key,
    prompt: `${small} じゅんに タップしよう`,
    items: shown.map(fmt),
    answer: sorted.map((s) => s.i),
    hint: hintVisual(shown),
    explain: {
      lines: [
        ...(conv.length ? [`${unitName(u)}に そろえると：${conv.join('、')}`] : []),
        `${small} じゅん：${sorted.map((s) => fmt(s.x)).join(' → ')}`,
      ],
      visual: qtyVisual(sorted.map((s) => ({ label: fmt(s.x), x: s.x }))),
      answerText: sorted.map((s) => fmt(s.x)).join(' → '),
    },
  };
}

function unitName(u: Unit) {
  return u === '分' ? '「分」' : u;
}

/** 単位のはしご */
export const ladder = (dim: 'volume' | 'length' | 'time'): Visual => ({ type: 'ladder', dim });

/** 数の候補（正解の 10 倍・10 分の 1 など、まちがえやすいもの） */
export function nearNumbers(n: number): number[] {
  const out = [n * 10, n * 100, n / 10, n / 100, n + 10, n * 1000];
  return out.filter((x) => Number.isInteger(x) && x > 0 && x !== n);
}

export function explainOf(lines: string[], answerText: string, visual?: Visual): Explain {
  return { lines, answerText, visual };
}

export function unitsOf(dim: 'volume' | 'length'): Unit[] {
  return DIM_UNITS[dim];
}

/** 絵：大きい単位の絵を n こ ならべ、1つぶんが 小さい単位で いくつかを そえる（例 1 L が 3こ、1つ 10 dL）。extra は のこりの ぶん */
export function groupsOf(big: Unit, n: number, small: Unit, extra?: UnitGroup): Visual {
  const each = UNIT_BASE[big] / UNIT_BASE[small];
  const note = fmtPart(each, small);
  const total = n * each + (extra ? (extra.n * UNIT_BASE[extra.u]) / UNIT_BASE[small] : 0);
  const left: UnitGroup[] = [];
  if (n > 0) left.push({ u: big, n, note });
  if (extra && extra.n > 0) left.push(extra);
  const one = `${fmtPart(1, big)}（${note}）`;
  const parts = [n > 0 ? `${one} が ${n}こ` : '', extra && extra.n > 0 ? fmtPart(extra.n, extra.u) : ''].filter(Boolean);
  const tail = extra && extra.n > 0 ? '' : ` ＝ ${fmtPart(n, big)}`;
  return { type: 'units', left, caption: `${parts.join(' と ')} → ${fmtPart(total, small)}${tail}` };
}

/** 絵：1 大きい単位 ＝ 小さい単位 の関係 */
export function relationVisual(big: Unit, small: Unit): Visual {
  const n = UNIT_BASE[big] / UNIT_BASE[small];
  const dim = dimOf(q(1, big));
  if (dim === 'volume' && small === 'mL') {
    return { type: 'beakers', items: [{ label: `1 ${big}`, mL: UNIT_BASE[big] }, { label: `${n} mL`, mL: UNIT_BASE[big] }] };
  }
  if (big === 'cm' && small === 'mm') return { type: 'ruler', fromMm: 0, toMm: 20, startMm: 0, endMm: 10, item: '1 cm' };
  if (dim === 'length') return { type: 'bars', dim: 'length', items: [{ label: `1 ${big}`, value: UNIT_BASE[big] }, { label: `${n} ${small}`, value: UNIT_BASE[big] }] };
  return { type: 'units', left: [{ u: big, n: 1 }], right: [{ u: small, n }], caption: `${fmtPart(1, big)} ＝ ${fmtPart(n, small)}` };
}
