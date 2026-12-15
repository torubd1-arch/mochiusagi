// 問題づくりの共通部品
import type { Rng } from '../core/rng';
import type { ChoiceOption, Explain, Question, Visual } from '../core/question';
import { DIM_UNITS, UNIT_BASE, dimOf, fmt, fmtDuration, q, toBase, type Qty, type Unit } from '../core/units';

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

/** 図：量の比が正しい図 */
export function qtyVisual(items: { label: string; x: Qty }[]): Visual {
  const d = dimOf(items[0].x);
  if (d === 'volume') return { type: 'beakers', items: items.map((it) => ({ label: it.label, mL: toBase(it.x) })) };
  return { type: 'bars', dim: d, items: items.map((it) => ({ label: it.label, value: toBase(it.x) })) };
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
