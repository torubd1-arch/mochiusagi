// まちがえた あとの「にた問題」。同じ技能で、もとの問題から できるだけ 少しだけ 変えた、答えの ちがう 問題を えらぶ。
import type { Question } from '../core/question';
import { makeRng } from '../core/rng';
import { makeQuestion } from './index';

/** 答えの中身（ならびや 位置ではなく、こたえそのもの） */
export function answerSig(q: Question): string {
  switch (q.kind) {
    case 'choice': return q.choices[q.answer].label;
    case 'compare': return q.answer;
    case 'order': return q.answer.map((j) => q.items[j]).join('|');
    case 'number': return String(q.answer);
    case 'clockSet': return `${q.target.h % 12}:${q.target.m}`;
  }
}

/** key を 数と それ以外に わける（例 roff:2:5:3 → ['roff:', 2, ':', 5, ...]） */
function tokens(key: string): (string | number)[] {
  return (key.match(/\d+|\D+/g) ?? []).map((t) => (/^\d+$/.test(t) ? Number(t) : t));
}

/** 2つの問題の ちがいの 大きさ。数が 少し ちがうだけ なら 小さい */
export function keyDistance(a: string, b: string): number {
  const ta = tokens(a.split('|').slice(1).join('|'));
  const tb = tokens(b.split('|').slice(1).join('|'));
  if (ta.length !== tb.length) return 1000;
  let d = 0;
  for (let i = 0; i < ta.length; i++) {
    const x = ta[i];
    const y = tb[i];
    if (x === y) continue;
    if (typeof x === 'number' && typeof y === 'number') d += 1 + Math.abs(x - y) / Math.max(10, Math.abs(x), Math.abs(y));
    else d += 10;
  }
  return d;
}

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/**
 * にた問題を つくる。n は 何回目の やりなおしか。avoid の key（コースの ほかの問題・これまでの やりなおし）は つかわない。
 * 答えが ちがう 問題が つくれない 技能では null。
 */
export function similarQuestion(q: Question, n: number, avoid: Iterable<string>): Question | null {
  const rng = makeRng(hash(`${q.id}~${n}`));
  const used = new Set<string>();
  const skip = new Set(avoid);
  const sig = answerSig(q);
  const base = q.id.split('~')[0].split('-')[0];
  let best: Question | null = null;
  let bestD = Infinity;
  for (let t = 0; t < 400; t++) {
    let c: Question;
    try {
      c = makeQuestion(rng, { skill: q.skill, tier: q.tier }, q.level, used, 0);
    } catch {
      break; // もう ちがう問題が つくれない
    }
    if (c.kind !== q.kind || c.key === q.key || skip.has(c.key) || answerSig(c) === sig) continue;
    const d = keyDistance(q.key, c.key);
    if (d < bestD) {
      best = c;
      bestD = d;
    }
  }
  return best && { ...best, id: `${base}-${best.key}~${n}` };
}
