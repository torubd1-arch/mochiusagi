// 関係のおまかせ提案。
// きまり：関係が 1 つもない 2 体にだけ提案する。確定した関係は読むだけで、決して書きかえない。
import type { Plush, Relation, RelationType } from '../data/types';
import { OPPOSITE_PERSONALITIES } from './options';
import { pairKey } from './relations';
import { makeRng, shuffle, pick } from './random';
import { sortKey } from './fuzzyDate';

export interface Suggestion {
  /** 提案の id（画面での区別用） */
  key: string;
  from: string;
  to: string;
  type: RelationType;
  reason: string;
  score: number;
}

export interface SuggestOptions {
  seed: number;
  max?: number;
  /** 却下した組（pairKey） */
  rejectedPairs?: Iterable<string>;
  /** 1 回の提案で 1 体が出てくる回数の上限 */
  perPlush?: number;
}

function overlap(a: string[], b: string[]): string[] {
  const set = new Set(a.map((x) => x.trim()).filter(Boolean));
  return [...new Set(b.map((x) => x.trim()))].filter((x) => x && set.has(x));
}

function gender(p: Plush): 'boy' | 'girl' | null {
  if (/男|オス/.test(p.character.gender)) return 'boy';
  if (/女|メス/.test(p.character.gender)) return 'girl';
  return null;
}

/** a のほうが年上（先におうちに来た）か */
function isOlder(a: Plush, b: Plush): boolean {
  const ka = sortKey(a.welcomeDate);
  const kb = sortKey(b.welcomeDate);
  if (ka !== kb) return ka < kb;
  return a.residentNo < b.residentNo;
}

/** 1 組についていちばん良さそうな提案（なければ null） */
export function bestCandidate(a: Plush, b: Plush): Omit<Suggestion, 'key'> | null {
  const cands: Omit<Suggestion, 'key'>[] = [];
  const ca = a.character;
  const cb = b.character;

  const pers = overlap(ca.personality, cb.personality);
  const persUnion = new Set([...ca.personality, ...cb.personality]).size;
  if (pers.length >= 2 || (pers.length === 1 && persUnion <= 3)) {
    cands.push({ from: a.id, to: b.id, type: 'bestFriend', reason: `せいかくが にている（${pers.join('・')}）`, score: 3 + pers.length });
  }
  for (const [x, y] of OPPOSITE_PERSONALITIES) {
    if ((ca.personality.includes(x) && cb.personality.includes(y)) || (ca.personality.includes(y) && cb.personality.includes(x))) {
      cands.push({ from: a.id, to: b.id, type: 'rival', reason: `せいかくが はんたい（${x} と ${y}）`, score: 2.6 });
      break;
    }
  }
  const foods = overlap(ca.likeFoods, cb.likeFoods);
  if (foods.length) cands.push({ from: a.id, to: b.id, type: 'friend', reason: `すきな 食べものが 同じ（${foods.join('・')}）`, score: 2 + foods.length * 0.5 });
  const hobbies = overlap(ca.hobbies, cb.hobbies);
  if (hobbies.length) cands.push({ from: a.id, to: b.id, type: 'sameTeam', reason: `しゅみが 同じ（${hobbies.join('・')}）`, score: 2.2 + hobbies.length * 0.5 });
  const likes = overlap(ca.likes, cb.likes);
  if (likes.length) cands.push({ from: a.id, to: b.id, type: 'nakayoshi', reason: `すきなことが 同じ（${likes.join('・')}）`, score: 1.8 + likes.length * 0.4 });
  const skills = overlap(ca.skills, cb.skills);
  if (skills.length) cands.push({ from: a.id, to: b.id, type: 'friend', reason: `とくいなことが 同じ（${skills.join('・')}）`, score: 1.6 + skills.length * 0.4 });
  if (ca.job.trim() && ca.job.trim() === cb.job.trim()) {
    cands.push({ from: a.id, to: b.id, type: 'sameJob', reason: `おしごとが 同じ（${ca.job.trim()}）`, score: 2.4 });
  }
  if (a.species.trim() && a.species.trim() === b.species.trim() && a.species !== 'そのほか') {
    const [older, younger] = isOlder(a, b) ? [a, b] : [b, a];
    const g = gender(older);
    const type: RelationType = g === 'boy' ? 'olderBrother' : g === 'girl' ? 'olderSister' : 'sibling';
    cands.push({ from: older.id, to: younger.id, type, reason: `同じ しゅるい（${a.species.trim()}）だから きょうだい かも`, score: 2.5 });
  }
  const groups = overlap(a.groups, b.groups);
  if (groups.length) cands.push({ from: a.id, to: b.id, type: 'nakayoshi', reason: `同じ グループ（${groups.join('・')}）`, score: 1.5 });

  if (!cands.length) return null;
  cands.sort((x, y) => y.score - x.score);
  return cands[0];
}

/**
 * 提案を作る。relations は読むだけ。
 * プロフィールが少ないときは、関係のない組からランダムに「なんとなく気が合いそう」を足す。
 */
export function suggestRelations(plushies: Plush[], relations: readonly Relation[], opt: SuggestOptions): Suggestion[] {
  const max = opt.max ?? 8;
  const perPlush = opt.perPlush ?? 2;
  const rng = makeRng(opt.seed);
  const taken = new Set(relations.map((r) => pairKey(r.from, r.to)));
  for (const k of opt.rejectedPairs ?? []) taken.add(k);

  const scored: (Omit<Suggestion, 'key'> & { jitter: number })[] = [];
  const freePairs: [Plush, Plush][] = [];
  for (let i = 0; i < plushies.length; i++) {
    for (let j = i + 1; j < plushies.length; j++) {
      const a = plushies[i];
      const b = plushies[j];
      if (taken.has(pairKey(a.id, b.id))) continue;
      freePairs.push([a, b]);
      const c = bestCandidate(a, b);
      if (c) scored.push({ ...c, jitter: rng() * 0.8 });
    }
  }
  scored.sort((x, y) => y.score + y.jitter - (x.score + x.jitter));

  const out: Suggestion[] = [];
  const count = new Map<string, number>();
  const used = new Set<string>();
  const canUse = (a: string, b: string) => (count.get(a) ?? 0) < perPlush && (count.get(b) ?? 0) < perPlush && !used.has(pairKey(a, b));
  const add = (s: Omit<Suggestion, 'key'>) => {
    out.push({ ...s, key: `${pairKey(s.from, s.to)}|${s.type}` });
    used.add(pairKey(s.from, s.to));
    count.set(s.from, (count.get(s.from) ?? 0) + 1);
    count.set(s.to, (count.get(s.to) ?? 0) + 1);
  };
  for (const s of scored) {
    if (out.length >= max) break;
    if (!canUse(s.from, s.to)) continue;
    const { jitter: _j, ...rest } = s;
    void _j;
    add(rest);
  }
  // プロフィールが少ないときのランダム提案
  if (out.length < max && out.length < Math.ceil(max / 2)) {
    const randomTypes: RelationType[] = ['friend', 'nakayoshi', 'childhoodFriend', 'friend'];
    const reasons = ['なんとなく 気が合いそう', 'いつも ちかくに いるから', 'はじめて会った日から 気になっている', 'いっしょに いると たのしそう'];
    for (const [a, b] of shuffle(rng, freePairs)) {
      if (out.length >= Math.ceil(max / 2) + 1 || out.length >= max) break;
      if (!canUse(a.id, b.id)) continue;
      add({ from: a.id, to: b.id, type: pick(rng, randomTypes), reason: pick(rng, reasons), score: 0.5 });
    }
  }
  return out;
}
